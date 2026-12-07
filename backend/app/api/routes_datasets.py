from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import SyntheticQuestionnaireDataset, User

router = APIRouter(prefix="/datasets", tags=["datasets"])
DATASET_KEY = "mira_synthetic_questionnaire_v1"


@router.get("/synthetic-questionnaire")
def synthetic_questionnaire(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    dataset = db.get(SyntheticQuestionnaireDataset, DATASET_KEY)
    if dataset is None:
        return {"available": False, "dataset_type": "synthetic"}
    return {"available": True, **dataset.summary}


@router.get("/gyn/status")
def gyn_status(user: User = Depends(get_current_user)):
    from app.services.gyn_dataset import load_dataset
    dataset = load_dataset()
    return {"available": dataset is not None, "mode": "extractive", "records": len(dataset.records) if dataset else 0}


@router.get("/fedcycle-summary")
def fedcycle_summary(user: User = Depends(get_current_user)):
    from app.services.fedcycle import load_summary
    summary = load_summary()
    if not summary:
        return {"available": False}
    return {"available": True, **summary.model_dump()}


@router.get("/pcos-research-summary")
def pcos_research_summary(user: User = Depends(get_current_user)):
    from app.services.pcos_dataset import load_summary
    summary = load_summary()
    return {"available": True, **summary.model_dump()} if summary else {"available": False}
