import pandas as pd
import joblib
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler


def build_features(fights_df, fighters_df):
    # Rebuild point-in-time features from raw fights and fighter profiles.
    fights_df = fights_df.copy()
    fights_df["Event_Date"] = pd.to_datetime(fights_df["Event_Date"], errors="coerce")

    def method_category(method):
        m = str(method).lower()
        if "ko" in m or "tko" in m or "sub" in m:
            return "finish"
        if "decision" in m:
            return "decision"
        return "other"

    fights_df["Method_Cat"] = fights_df["Method"].apply(method_category)

    a = fights_df[["Event_Date", "Fighter_1", "Fighter_2", "Winner", "Method_Cat"]].copy()
    a.columns = ["date", "fighter", "opponent", "winner", "method_cat"]
    b = fights_df[["Event_Date", "Fighter_2", "Fighter_1", "Winner", "Method_Cat"]].copy()
    b.columns = ["date", "fighter", "opponent", "winner", "method_cat"]

    lng = pd.concat([a, b], ignore_index=True)
    lng["won"] = (lng["fighter"] == lng["winner"]).astype(int)
    lng = lng.sort_values(["fighter", "date"]).reset_index(drop=True)

    prof = fighters_df[["Fighter_Name", "DOB"]].copy()
    prof["DOB"] = pd.to_datetime(prof["DOB"], errors="coerce")
    lng = lng.merge(prof, left_on="fighter", right_on="Fighter_Name", how="left")
    lng = lng.drop(columns=["Fighter_Name"])

    lng["is_win"] = lng["won"]
    lng["is_finish_win"] = ((lng["won"] == 1) & (lng["method_cat"] == "finish")).astype(int)
    lng["is_decision_win"] = ((lng["won"] == 1) & (lng["method_cat"] == "decision")).astype(int)

    grp = lng.groupby("fighter", group_keys=False)
    lng["prior_fights"] = grp.cumcount()
    lng["prior_wins"] = grp["is_win"].cumsum() - lng["is_win"]
    lng["prior_finish_wins"] = grp["is_finish_win"].cumsum() - lng["is_finish_win"]
    lng["prior_decision_wins"] = grp["is_decision_win"].cumsum() - lng["is_decision_win"]
    lng["prev_date"] = grp["date"].shift(1)

    lng["layoff_days"] = (lng["date"] - lng["prev_date"]).dt.days
    lng["age"] = (lng["date"] - lng["DOB"]).dt.days / 365.25
    lng["win_pct"] = lng["prior_wins"] / lng["prior_fights"].replace(0, pd.NA)
    lng["finish_rate"] = lng["prior_finish_wins"] / lng["prior_wins"].replace(0, pd.NA)
    lng["decision_rate"] = lng["prior_decision_wins"] / lng["prior_wins"].replace(0, pd.NA)

    feats = ["age", "layoff_days", "win_pct", "finish_rate", "decision_rate"]
    slim = lng[["date", "fighter", "opponent", "won"] + feats].copy()

    sa = slim.rename(columns={
        "fighter": "fighter_a", "opponent": "fighter_b", "won": "a_won",
        "age": "a_age", "layoff_days": "a_layoff", "win_pct": "a_winpct",
        "finish_rate": "a_finish", "decision_rate": "a_decision"})
    sb = slim.rename(columns={
        "fighter": "fighter_b", "opponent": "fighter_a",
        "age": "b_age", "layoff_days": "b_layoff", "win_pct": "b_winpct",
        "finish_rate": "b_finish", "decision_rate": "b_decision"})
    sb = sb[["date", "fighter_a", "fighter_b",
             "b_age", "b_layoff", "b_winpct", "b_finish", "b_decision"]]

    merged = sa.merge(sb, on=["date", "fighter_a", "fighter_b"], how="inner")
    merged["d_age"] = merged["a_age"] - merged["b_age"]
    merged["d_layoff"] = merged["a_layoff"] - merged["b_layoff"]
    merged["d_winpct"] = merged["a_winpct"] - merged["b_winpct"]
    merged["d_finish"] = merged["a_finish"] - merged["b_finish"]
    merged["d_decision"] = merged["a_decision"] - merged["b_decision"]

    diffs = ["d_age", "d_layoff", "d_winpct", "d_finish", "d_decision"]
    model_df = merged.dropna(subset=diffs).sort_values("date").reset_index(drop=True)

    latest_feats = lng.sort_values("date").groupby("fighter").tail(1).set_index("fighter")
    return model_df, latest_feats, diffs


def train_model(model_df, diffs):
    # Train the final model on all available fights.
    X = model_df[diffs].values
    y = model_df["a_won"].values
    scaler = StandardScaler().fit(X)
    clf = LogisticRegression(max_iter=1000).fit(scaler.transform(X), y)
    return clf, scaler


def retrain_with_new_results(new_results_path):
    # Merge the client's new results with history and retrain.
    required = ["Event_Date", "Fighter_1", "Fighter_2", "Winner", "Method"]
    new_rows = pd.read_csv(new_results_path)

    missing = [c for c in required if c not in new_rows.columns]
    if missing:
        return "New file is missing columns: " + str(missing)

    history = pd.read_csv("fights_history.csv")
    profiles = pd.read_csv("fighters_profiles.csv")
    combined = pd.concat([history, new_rows[required]], ignore_index=True)
    combined = combined.drop_duplicates(
        subset=["Event_Date", "Fighter_1", "Fighter_2"], keep="last")

    model_df, latest_feats, diffs = build_features(combined, profiles)
    clf, scaler = train_model(model_df, diffs)

    joblib.dump(clf, "ufc_model.joblib")
    joblib.dump(scaler, "ufc_scaler.joblib")
    latest_feats.to_csv("fighter_features.csv")
    combined.to_csv("fights_history.csv", index=False)

    print("Retrained on", len(model_df), "fights")
    print("History now has", len(combined), "total fights")
    return clf, scaler, latest_feats


def predict_fight(fighter_a, fighter_b):
    # Predict a matchup using the latest saved model and features.
    clf = joblib.load("ufc_model.joblib")
    scaler = joblib.load("ufc_scaler.joblib")
    feats = pd.read_csv("fighter_features.csv").set_index("fighter")

    for name in (fighter_a, fighter_b):
        if name not in feats.index:
            return "No history found for " + name

    fa = feats.loc[fighter_a]
    fb = feats.loc[fighter_b]

    # Handle missing features (NaN) using dataset medians
    # Median values: age=31.5, layoff=196.0, win_pct=0.5, finish=0.5, decision=0.5
    fa_age = float(fa["age"]) if not pd.isna(fa["age"]) else 31.5
    fb_age = float(fb["age"]) if not pd.isna(fb["age"]) else 31.5
    fa_layoff = float(fa["layoff_days"]) if not pd.isna(fa["layoff_days"]) else 196.0
    fb_layoff = float(fb["layoff_days"]) if not pd.isna(fb["layoff_days"]) else 196.0
    fa_winpct = float(fa["win_pct"]) if not pd.isna(fa["win_pct"]) else 0.5
    fb_winpct = float(fb["win_pct"]) if not pd.isna(fb["win_pct"]) else 0.5
    fa_finish = float(fa["finish_rate"]) if not pd.isna(fa["finish_rate"]) else 0.5
    fb_finish = float(fb["finish_rate"]) if not pd.isna(fb["finish_rate"]) else 0.5
    fa_decision = float(fa["decision_rate"]) if not pd.isna(fa["decision_rate"]) else 0.5
    fb_decision = float(fb["decision_rate"]) if not pd.isna(fb["decision_rate"]) else 0.5

    diff = [[
        fa_age - fb_age,
        fa_layoff - fb_layoff,
        fa_winpct - fb_winpct,
        fa_finish - fb_finish,
        fa_decision - fb_decision,
    ]]

    prob_a = clf.predict_proba(scaler.transform(diff))[0][1]
    prob_b = 1 - prob_a
    winner = fighter_a if prob_a > prob_b else fighter_b

    # Helper function to convert values to JSON-friendly format
    def clean_val(v):
        return round(float(v), 3) if not pd.isna(v) else None

    return {
        "predicted_winner": winner,
        fighter_a: round(float(prob_a), 3),
        fighter_b: round(float(prob_b), 3),
        "fighter_a_stats": {
            "age": clean_val(fa["age"]),
            "layoff_days": int(fa["layoff_days"]) if not pd.isna(fa["layoff_days"]) else None,
            "win_pct": clean_val(fa["win_pct"]),
            "finish_rate": clean_val(fa["finish_rate"]),
            "decision_rate": clean_val(fa["decision_rate"]),
            "prior_fights": int(fa["prior_fights"]) if not pd.isna(fa["prior_fights"]) else 0,
            "prior_wins": int(fa["prior_wins"]) if not pd.isna(fa["prior_wins"]) else 0,
            "is_imputed": {
                "age": pd.isna(fa["age"]),
                "layoff_days": pd.isna(fa["layoff_days"]),
                "win_pct": pd.isna(fa["win_pct"]),
                "finish_rate": pd.isna(fa["finish_rate"]),
                "decision_rate": pd.isna(fa["decision_rate"]),
            }
        },
        "fighter_b_stats": {
            "age": clean_val(fb["age"]),
            "layoff_days": int(fb["layoff_days"]) if not pd.isna(fb["layoff_days"]) else None,
            "win_pct": clean_val(fb["win_pct"]),
            "finish_rate": clean_val(fb["finish_rate"]),
            "decision_rate": clean_val(fb["decision_rate"]),
            "prior_fights": int(fb["prior_fights"]) if not pd.isna(fb["prior_fights"]) else 0,
            "prior_wins": int(fb["prior_wins"]) if not pd.isna(fb["prior_wins"]) else 0,
            "is_imputed": {
                "age": pd.isna(fb["age"]),
                "layoff_days": pd.isna(fb["layoff_days"]),
                "win_pct": pd.isna(fb["win_pct"]),
                "finish_rate": pd.isna(fb["finish_rate"]),
                "decision_rate": pd.isna(fb["decision_rate"]),
            }
        }
    }

