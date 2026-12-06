import os
import smtplib
import traceback
from email.message import EmailMessage
from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.responses import JSONResponse

app = FastAPI()

SMTP_SERVER = os.getenv("SMTP_SERVER", "").strip()
SMTP_PORT_RAW = os.getenv("SMTP_PORT", "465").strip()
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
MAIL_TO = os.getenv("MAIL_TO", "").strip()


def validate_config() -> None:
    missing = []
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

    try:
        saved_files: list[tuple[str, bytes, str]] = []
        for file in order_files:
            if file and file.filename:
                content = await file.read()
                saved_files.append((file.filename, content, file.content_type or "application/octet-stream"))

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

        return JSONResponse({"success": True, "message": "Заявка успешно отправлена"})

    except HTTPException:
        raise
    except Exception as e:
        err_text = repr(e)
        print(f"Ошибка при обработке заявки: {err_text}", flush=True)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=err_text)