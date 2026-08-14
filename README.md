# UFC Fight Outcome Prediction Model

Predicts the winner of a UFC/MMA matchup and gives a win probability
for each fighter, using five simple per-fighter features.

## Features used
For each fighter, computed from their history before the fight:
1. Age at fight time
2. Layoff (days since previous fight)
3. Win percentage
4. Finish rate (KO/TKO and submission wins as a share of wins)
5. Decision win rate

The model compares Fighter A and Fighter B on these five features
and predicts who wins.

## Files
- ufc_model.joblib        Trained model
- ufc_scaler.joblib       Feature scaler
- fighter_features.csv    Latest features for every known fighter
- fights_history.csv      Full fight history used for training
- fighters_profiles.csv   Fighter profiles (date of birth etc.)
- new_results_template.csv Template for adding new fight results
- ufc_pipeline.py         All functions (build, train, retrain, predict)

## Predict a matchup
    from ufc_pipeline import predict_fight
    print(predict_fight("Fighter A Name", "Fighter B Name"))

Output example:
    {'predicted_winner': 'Fighter A Name',
     'Fighter A Name': 0.61, 'Fighter B Name': 0.39}

Fighter names must match the names in fighter_features.csv.

## Update the model with new fights
1. Open new_results_template.csv.
2. Add one row per new fight. Required columns:
   Event_Date, Fighter_1, Fighter_2, Winner, Method
   Use YYYY-MM-DD for the date. Method can be KO/TKO,
   Submission, or Decision.
3. Save the file, for example as new_fights.csv.
4. Run:
       from ufc_pipeline import retrain_with_new_results
       retrain_with_new_results("new_fights.csv")

The model retrains on the updated history and saves itself.
No code changes are needed.

## Model performance
Tested on the most recent 20 percent of fights, not used in training.
- Accuracy: about 62 percent
- AUC: about 0.67

This is in line with public UFC prediction baselines for simple
feature sets.
