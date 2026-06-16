ENDPOINTS = [
    # AWS Regions
    {"id": "aws-us-east-1", "name": "AWS US East (N. Virginia)", "url": "https://dynamodb.us-east-1.amazonaws.com", "provider": "AWS", "region": "us-east-1", "lat": 38.13, "lon": -78.45, "country": "US"},
    {"id": "aws-us-west-2", "name": "AWS US West (Oregon)", "url": "https://dynamodb.us-west-2.amazonaws.com", "provider": "AWS", "region": "us-west-2", "lat": 45.52, "lon": -122.67, "country": "US"},
    {"id": "aws-eu-west-1", "name": "AWS EU West (Ireland)", "url": "https://dynamodb.eu-west-1.amazonaws.com", "provider": "AWS", "region": "eu-west-1", "lat": 53.33, "lon": -6.25, "country": "IE"},
    {"id": "aws-eu-central-1", "name": "AWS EU Central (Frankfurt)", "url": "https://dynamodb.eu-central-1.amazonaws.com", "provider": "AWS", "region": "eu-central-1", "lat": 50.11, "lon": 8.68, "country": "DE"},
    {"id": "aws-ap-southeast-1", "name": "AWS Asia Pacific (Singapore)", "url": "https://dynamodb.ap-southeast-1.amazonaws.com", "provider": "AWS", "region": "ap-southeast-1", "lat": 1.35, "lon": 103.82, "country": "SG"},
    {"id": "aws-ap-northeast-1", "name": "AWS Asia Pacific (Tokyo)", "url": "https://dynamodb.ap-northeast-1.amazonaws.com", "provider": "AWS", "region": "ap-northeast-1", "lat": 35.68, "lon": 139.69, "country": "JP"},
    {"id": "aws-sa-east-1", "name": "AWS South America (São Paulo)", "url": "https://dynamodb.sa-east-1.amazonaws.com", "provider": "AWS", "region": "sa-east-1", "lat": -23.55, "lon": -46.63, "country": "BR"},
    # Azure Regions
    {"id": "azure-eastus", "name": "Azure East US", "url": "https://eastus.blob.core.windows.net", "provider": "Azure", "region": "eastus", "lat": 37.37, "lon": -79.82, "country": "US"},
    {"id": "azure-westeurope", "name": "Azure West Europe (Netherlands)", "url": "https://westeurope.blob.core.windows.net", "provider": "Azure", "region": "westeurope", "lat": 52.37, "lon": 4.89, "country": "NL"},
    {"id": "azure-southeastasia", "name": "Azure Southeast Asia (Singapore)", "url": "https://southeastasia.blob.core.windows.net", "provider": "Azure", "region": "southeastasia", "lat": 1.29, "lon": 103.85, "country": "SG"},
    # GCP Regions
    {"id": "gcp-us-central1", "name": "GCP US Central (Iowa)", "url": "https://storage.googleapis.com", "provider": "GCP", "region": "us-central1", "lat": 41.87, "lon": -93.10, "country": "US"},
    {"id": "gcp-europe-west1", "name": "GCP Europe West (Belgium)", "url": "https://www.googleapis.com", "provider": "GCP", "region": "europe-west1", "lat": 50.45, "lon": 3.82, "country": "BE"},
    # CDN / General
    {"id": "cloudflare", "name": "Cloudflare (Global CDN)", "url": "https://cloudflare.com", "provider": "Cloudflare", "region": "global", "lat": 37.78, "lon": -122.42, "country": "US"},
    {"id": "google-dns", "name": "Google DNS (8.8.8.8)", "url": "https://dns.google", "provider": "Google", "region": "global", "lat": 37.42, "lon": -122.08, "country": "US"},
    {"id": "fastly-london", "name": "Fastly CDN (London)", "url": "https://www.fastly.com", "provider": "Fastly", "region": "eu-west", "lat": 51.51, "lon": -0.13, "country": "GB"},
]
