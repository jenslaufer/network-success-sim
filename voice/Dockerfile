# Voice-over: Piper (offline TTS) + ffmpeg. Models are downloaded by render.sh, not baked in.
FROM python:3.12-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg curl \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir piper-tts==1.9.2
WORKDIR /app
