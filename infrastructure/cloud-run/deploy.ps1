# ResQSwarm Google Cloud Run Deployment Script (PowerShell)
param(
  [Parameter(Mandatory=$true)][string]$ProjectId,
  [string]$Region = "asia-south1"
)

gcloud config set project $ProjectId
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

gcloud artifacts repositories create resqswarm-repo `
  --repository-format=docker `
  --location=$Region `
  --description="ResQSwarm container images"

gcloud builds submit --config cloudbuild.yaml .
