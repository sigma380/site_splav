import os
import smtplib
import traceback
from email.message import EmailMessage
from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.responses import JSONResponse
import httpx

app = FastAPI()

TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "").strip()

SMTP_SERVER = os.getenv("SMTP_SERVER", "").strip()
SMTP_PORT_RAW = os.getenv("SMTP_PORT", "465").strip()
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
MAIL_TO = os.getenv("MAIL_TO", "").strip()


def validate_config() -> None:
    missing = []
    if not TELEGRAM_BOT_TOKEN:
        missing.append("TELEGRAM_BOT_TOKEN")
    if not TELEGRAM_CHAT_ID:
        missing.append("TELEGRAM_CHAT_ID")
    if not SMTP_SERVER:
        missing.append("SMTP_SERVER")
    if not SMTP_USER:
        missing.append("SMTP_USER")
    if not SMTP_PASSWORD:
        missing.append("SMTP_PASSWORD")
    if not MAIL_TO:
        missing.append("MAIL_TO")

    try:
        int(SMTP_PORT_RAW)
    except ValueError:
        missing.append("SMTP_PORT (должно быть числом)")

    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"Не заданы или некорректны переменные окружения в .env: {', '.join(missing)}",
        )


@app.post("/api/send-order")
async def send_order(
    order_description: str = Form(""),
    user_contact: str = Form(...),
    order_files: list[UploadFile] = File([]),
):
    validate_config()
    smtp_port = int(SMTP_PORT_RAW)

    saved_files: list[tuple[str, bytes, str]] = []
    for file in order_files:
        if file and file.filename:
            content = await file.read()
            saved_files.append((file.filename, content, file.content_type or "application/octet-stream"))

    tg_message = (
        "🚀 <b>Новая заявка с сайта СПЛАВ!</b>\n\n"
        f"👤 <b>Контакты:</b> {user_contact}\n"
        f"📝 <b>Описание:</b> {order_description or 'Не указано'}\n"
        f"📎 <b>Файлов прикреплено:</b> {len(saved_files)}"
    )

    tg_ok = False
    email_ok = False
    errors: list[str] = []

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            tg_resp = await client.post(
                f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage",
                json={
                    "chat_id": TELEGRAM_CHAT_ID,
                    "text": tg_message,
                    "parse_mode": "HTML",
                },
            )
            tg_resp.raise_for_status()

            for filename, file_bytes, content_type in saved_files:
                doc_resp = await client.post(
                    f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendDocument",
                    data={"chat_id": TELEGRAM_CHAT_ID, "caption": f"Файл: {filename}"},
                    files={"document": (filename, file_bytes, content_type)},
                )
                doc_resp.raise_for_status()
        tg_ok = True
    except Exception as e:
        err_text = repr(e)
        errors.append(f"Telegram: {err_text}")
        print(f"Ошибка при отправке в Telegram: {err_text}", flush=True)
        traceback.print_exc()

    try:
        msg = EmailMessage()
        msg["Subject"] = f"Новая заявка с сайта от: {user_contact[:30]}"
        msg["From"] = SMTP_USER
        msg["To"] = MAIL_TO
        msg.set_content(
            "Поступила новая заявка на расчет металлоизделий:\n\n"
            f"Контактные данные: {user_contact}\n\n"
            f"Описание заказа:\n{order_description}\n"
        )

        for filename, file_bytes, _ in saved_files:
            msg.add_attachment(
                file_bytes,
                maintype="application",
                subtype="octet-stream",
                filename=filename,
            )

        with smtplib.SMTP_SSL(SMTP_SERVER, smtp_port, timeout=15) as server:
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
        email_ok = True
    except Exception as e:
        err_text = repr(e)
        errors.append(f"SMTP: {err_text}")
        print(f"Ошибка при отправке на Email: {err_text}", flush=True)
        traceback.print_exc()

    if not tg_ok and not email_ok:
        raise HTTPException(status_code=500, detail="; ".join(errors))

    return JSONResponse({"success": True, "message": "Заявка успешно отправлена"})