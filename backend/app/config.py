from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    anthropic_api_key: str
    model: str = "claude-haiku-4-5-20251001"
    data_dir: Path = Path(__file__).parent.parent.parent / "data" / "processed"
    rate_limit_per_minute: int = 20

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
