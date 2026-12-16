FROM python:3.13-slim

WORKDIR /app

RUN pip install --no-cache-dir flask docker psutil

COPY app.py recovery.py ./
COPY templates/ templates/
COPY static/ static/

EXPOSE 5001

CMD ["python", "-m", "flask", "--app", "app", "run", "--host=0.0.0.0", "--port=5001"]