import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field
from typing import Literal, List
from fastapi.middleware.cors import CORSMiddleware

model = joblib.load('Mental_Health_Model.pkl')
top_countries = ['Other','India','USA','Canada','Australia','UK','Germany','Mexico','Turkey','France']

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


#A first Pydantic Model
class StudentData(BaseModel):
    age                     : int   = Field(..., ge=10, le=100)
    gender                  : Literal['Male', 'Female']
    country                 : str
    academic_level          : Literal['Undergraduate', 'Graduate', 'High School']
    most_used_platform      : Literal['Facebook', 'LinkedIn', 'Instagram', 'Snapchat','Twitter','YouTube', 'TikTok', 'LINE', 'KakaoTalk', 'VKontakte', 'WhatsApp','WeChat']
    purpose_of_use          : Literal['Networking', 'Education', 'Entertainment', 'News']
    avg_daily_usage_hours   : float = Field(..., ge=0, le=24)
    daily_unlocks           : int   = Field(..., ge=0)
    study_hours             : float = Field(..., ge=0, le=24)
    physical_activity_hours : float = Field(..., ge=0, le=24)
    sleep_hours_per_night   : float = Field(..., ge=0, le=24)
    stress_level            : Literal['Medium', 'Low', 'Very High', 'High']


class KeyFactor(BaseModel):
    factor                  : str
    status                  : str
    detail                  : str


class WhatIfScenario(BaseModel):
    habit_change            : str
    new_score               : float
    score_change            : float


# Describe what we send back
class PredictionResponse(BaseModel):
    predicted_mental_health_score : float
    key_factors                   : List[KeyFactor]
    what_if_scenarios             : List[WhatIfScenario]
    #6.777777 -> float


@app.get('/')
def greet():
    return {'message': 'Welcome to Mindscope'}


@app.post('/predict', response_model=PredictionResponse) #6.77777
def predict(data: StudentData):

    country_group = data.country if data.country in top_countries else "Other"

    input_row = pd.DataFrame([{
        'Age'                       : data.age,
        'Gender'                    : data.gender,
        'Country'                   : data.country,
        'Academic_Level'            : data.academic_level,
        'Most_Used_Platform'        : data.most_used_platform,
        'Purpose_Of_Use'            : data.purpose_of_use,
        'Avg_Daily_Usage_Hours'     : data.avg_daily_usage_hours,
        'Daily_Unlocks'             : data.daily_unlocks,
        'Study_Hours'               : data.study_hours,
        'Physical_Activity_Hours'   : data.physical_activity_hours,
        'Sleep_Hours_Per_Night'     : data.sleep_hours_per_night,
        'Stress_Level'              : data.stress_level,
        'Grouped_country'           : country_group
    }])

    prediction = round(float(model.predict(input_row)[0]), 2) #6.77

    # Key Habit Factors
    factors = []
    if data.sleep_hours_per_night < 7:
        factors.append(KeyFactor(factor='Sleep', status='Risk', detail=f'{data.sleep_hours_per_night} hrs/night is below the 7-8 hr healthy range'))
    else:
        factors.append(KeyFactor(factor='Sleep', status='Positive', detail=f'{data.sleep_hours_per_night} hrs/night supports good recovery'))

    if data.avg_daily_usage_hours > 4:
        factors.append(KeyFactor(factor='Social Media', status='Risk', detail=f'{data.avg_daily_usage_hours} hrs/day is higher than the recommended limit'))
    else:
        factors.append(KeyFactor(factor='Social Media', status='Positive', detail=f'{data.avg_daily_usage_hours} hrs/day is within a balanced range'))

    if data.physical_activity_hours < 0.5:
        factors.append(KeyFactor(factor='Physical Activity', status='Risk', detail=f'{data.physical_activity_hours} hrs/day is lower than the 30-min daily baseline'))
    else:
        factors.append(KeyFactor(factor='Physical Activity', status='Positive', detail=f'{data.physical_activity_hours} hrs/day contributes positively'))

    if data.stress_level in ['High', 'Very High']:
        factors.append(KeyFactor(factor='Stress Level', status='Risk', detail=f'{data.stress_level} stress strongly pulls wellness scores down'))

    # What-If Simulator
    scenarios = []
    changes = [
        ('Sleep +1 hour/night',            'Sleep_Hours_Per_Night',   min(24.0, data.sleep_hours_per_night + 1.0)),
        ('Social Media -1 hour/day',       'Avg_Daily_Usage_Hours',   max(0.0, data.avg_daily_usage_hours - 1.0)),
        ('Physical Activity +0.5 hr/day',  'Physical_Activity_Hours', min(24.0, data.physical_activity_hours + 0.5)),
    ]

    for label, col, new_val in changes:
        modified_row      = input_row.copy()
        modified_row[col] = new_val
        sim_score         = round(float(model.predict(modified_row)[0]), 2)
        diff              = round(sim_score - prediction, 2)
        scenarios.append(WhatIfScenario(habit_change=label, new_score=sim_score, score_change=diff))

    return PredictionResponse(
        predicted_mental_health_score = prediction,
        key_factors                   = factors,
        what_if_scenarios             = scenarios
    )