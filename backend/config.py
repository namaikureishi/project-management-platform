import os
from functools import lru_cache
from dotenv import load_dotenv
from google.cloud import secretmanager

IS_CLOUD = os.getenv("GAE_ENV") == "standard"

if not IS_CLOUD:
    load_dotenv()


@lru_cache(maxsize=None)
def get_secret(env_name, secret_name):
    if not IS_CLOUD:
        return os.environ[env_name]

    client = secretmanager.SecretManagerServiceClient()

    name = (
        "projects/project-management-app-516323/"
        f"secrets/{secret_name}/versions/latest"
    )

    response = client.access_secret_version(
        request={"name": name}
    )

    return response.payload.data.decode("utf-8")