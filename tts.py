import io
import threading
from typing import Any, Literal

import edge_tts
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from gtts import gTTS
from pydantic import BaseModel, Field

VoiceId = Literal[
    "hi-IN-MadhurNeural",
    "hi-IN-SwaraNeural",
    "mr-IN-ManoharNeural",
    "mr-IN-AarohiNeural",
    "ta-IN-ValluvarNeural",
    "ta-IN-PallaviNeural",
    "te-IN-MohanNeural",
    "te-IN-ShrutiNeural",
    "bn-IN-BashkarNeural",
    "bn-IN-TanishaaNeural",
    "en-IN-PrabhatNeural",
    "en-IN-NeerjaNeural",
    "gu-IN-NiranjanNeural",
    "gu-IN-DhwaniNeural",
    "kn-IN-GaganNeural",
    "kn-IN-SapnaNeural",
    "ml-IN-MidhunNeural",
    "ml-IN-SobhanaNeural",
    "ur-IN-SalmanNeural",
    "ur-IN-GulNeural",
    "gtts:ne",
    "gtts:pa",
    "facebook/mms-tts-ory",
    "facebook/mms-tts-mni",
    "facebook/mms-tts-asm",
    "facebook/mms-tts-brx",
    "facebook/mms-tts-doi",
    "facebook/mms-tts-kas",
    "facebook/mms-tts-kok",
    "facebook/mms-tts-mai",
    "facebook/mms-tts-san",
    "facebook/mms-tts-sat",
    "facebook/mms-tts-snd",
]
GTTS_LANGUAGES = {"gtts:ne": "ne", "gtts:pa": "pa"}
MMS_MODELS_BY_LANGUAGE = {
    "or": "facebook/mms-tts-ory",
    "mni": "facebook/mms-tts-mni",
    "as": "facebook/mms-tts-asm",
    "brx": "facebook/mms-tts-brx",
    "doi": "facebook/mms-tts-doi",
    "ks": "facebook/mms-tts-kas",
    "kok": "facebook/mms-tts-kok",
    "mai": "facebook/mms-tts-mai",
    "sa": "facebook/mms-tts-san",
    "sat": "facebook/mms-tts-sat",
    "sd": "facebook/mms-tts-snd",
}
MMS_VOICE_TO_LANGUAGE = {
    model_id: language for language, model_id in MMS_MODELS_BY_LANGUAGE.items()
}
MMS_MODEL_CACHE: dict[str, tuple[Any, Any]] = {}
MMS_MODEL_CACHE_LOCK = threading.Lock()

app = FastAPI(title="AirNest Text-to-Speech")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    voice: VoiceId = "hi-IN-MadhurNeural"


async def stream_edge_audio(text: str, voice: VoiceId):
    communicator = edge_tts.Communicate(text, voice)
    async for chunk in communicator.stream():
        if chunk["type"] == "audio":
            yield chunk["data"]


def stream_gtts_audio(text: str, language: str):
    yield from gTTS(text=text, lang=language).stream()


def load_mms_model(model_id: str) -> tuple[Any, Any]:
    with MMS_MODEL_CACHE_LOCK:
        cached = MMS_MODEL_CACHE.get(model_id)
        if cached is not None:
            return cached

        from transformers import AutoTokenizer, VitsModel

        tokenizer = AutoTokenizer.from_pretrained(model_id)
        model = VitsModel.from_pretrained(model_id)
        model.eval()
        MMS_MODEL_CACHE[model_id] = (tokenizer, model)
        return tokenizer, model


def stream_mms_audio(text: str, model_id: str):
    import numpy as np
    import torch
    from scipy.io import wavfile

    tokenizer, model = load_mms_model(model_id)
    inputs = tokenizer(text, return_tensors="pt")
    with torch.inference_mode():
        waveform = model(**inputs).waveform.squeeze().cpu().numpy()

    pcm_waveform = (np.clip(waveform, -1.0, 1.0) * 32767).astype(np.int16)
    wav_buffer = io.BytesIO()
    wavfile.write(wav_buffer, model.config.sampling_rate, pcm_waveform)
    return iter((wav_buffer.getvalue(),))


@app.post(
    "/tts",
    response_class=StreamingResponse,
    responses={
        200: {
            "content": {
                media_type: {"schema": {"type": "string", "format": "binary"}}
                for media_type in ("audio/mpeg", "audio/wav")
            }
        }
    },
)
def create_speech(request: TTSRequest):
    if not request.text.strip():
        raise HTTPException(status_code=422, detail="Text must not be blank.")

    if request.voice in MMS_VOICE_TO_LANGUAGE:
        model_id = request.voice
        return StreamingResponse(
            stream_mms_audio(request.text, model_id),
            media_type="audio/wav",
            headers={"Cache-Control": "no-store"},
        )

    if request.voice in GTTS_LANGUAGES:
        audio_stream = stream_gtts_audio(request.text, GTTS_LANGUAGES[request.voice])
    else:
        audio_stream = stream_edge_audio(request.text, request.voice)

    return StreamingResponse(
        audio_stream,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )
