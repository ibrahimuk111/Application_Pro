import os
import pandas as pd
from flask import Flask, request, jsonify, render_template
import ufc_pipeline

app = Flask(__name__)

# Cache fighter list to avoid reloading CSV on every search
def get_fighters_list():
    try:
        df = pd.read_csv("fighter_features.csv")
        
        fighters = []
        for _, row in df.iterrows():
            # We use pd.isna to robustly check for missing data in pandas Series
            age = float(row["age"]) if not pd.isna(row["age"]) else None
            layoff = int(row["layoff_days"]) if not pd.isna(row["layoff_days"]) else None
            win_pct = float(row["win_pct"]) if not pd.isna(row["win_pct"]) else None
            finish = float(row["finish_rate"]) if not pd.isna(row["finish_rate"]) else None
            decision = float(row["decision_rate"]) if not pd.isna(row["decision_rate"]) else None
            prior_fights = int(row["prior_fights"]) if not pd.isna(row["prior_fights"]) else 0
            prior_wins = int(row["prior_wins"]) if not pd.isna(row["prior_wins"]) else 0
            
            fighters.append({
                "name": str(row["fighter"]),
                "age": round(age, 1) if age is not None else None,
                "layoff_days": layoff,
                "win_pct": round(win_pct, 3) if win_pct is not None else None,
                "finish_rate": round(finish, 3) if finish is not None else None,
                "decision_rate": round(decision, 3) if decision is not None else None,
                "prior_fights": prior_fights,
                "prior_wins": prior_wins,
            })
        
        # Sort alphabetically by fighter name
        fighters = sorted(fighters, key=lambda x: x["name"])
        return fighters
    except Exception as e:
        print("Error reading fighters list:", str(e))
        return []

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/fighters", methods=["GET"])
def api_fighters():
    fighters = get_fighters_list()
    return jsonify(fighters)

@app.route("/api/predict", methods=["POST"])
def api_predict():
    data = request.get_json()
    if not data or "fighter_a" not in data or "fighter_b" not in data:
        return jsonify({"error": "Fighter A and Fighter B names are required."}), 400
    
    fighter_a = data["fighter_a"].strip()
    fighter_b = data["fighter_b"].strip()
    
    if fighter_a == fighter_b:
        return jsonify({"error": "Please select two different fighters."}), 400
        
    try:
        result = ufc_pipeline.predict_fight(fighter_a, fighter_b)
        if isinstance(result, str):
            return jsonify({"error": result}), 400
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": f"Prediction failed: {str(e)}"}), 500

@app.route("/api/retrain", methods=["POST"])
def api_retrain():
    temp_path = None
    try:
        # Check if file is uploaded
        if "file" in request.files:
            file = request.files["file"]
            if file.filename == "":
                return jsonify({"error": "No file selected for upload."}), 400
            
            temp_path = "temp_uploaded_fights.csv"
            file.save(temp_path)
            
        # Check if form data is sent
        elif request.is_json:
            data = request.get_json()
            required = ["Event_Date", "Fighter_1", "Fighter_2", "Winner", "Method"]
            if not data or not all(k in data for k in required):
                return jsonify({"error": f"Manual input requires fields: {required}"}), 400
            
            # Write a single line temporary CSV
            temp_path = "temp_manual_fight.csv"
            single_fight_df = pd.DataFrame([data])
            single_fight_df.to_csv(temp_path, index=False)
            
        else:
            return jsonify({"error": "No valid data received (upload a CSV or send JSON metadata)."}), 400
            
        # Call retraining pipeline
        ret = ufc_pipeline.retrain_with_new_results(temp_path)
        
        # Clean up temp file
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
            
        if isinstance(ret, str):
            return jsonify({"error": ret}), 400
            
        # Let's count how many total fights we have in our history
        history_df = pd.read_csv("fights_history.csv")
        total_fights = len(history_df)
        
        return jsonify({
            "status": "success",
            "message": "Model retrained successfully!",
            "total_fights": total_fights
        })
        
    except Exception as e:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
        return jsonify({"error": f"Retraining failed: {str(e)}"}), 500

if __name__ == "__main__":
    app.run(debug=True, port=5000)
