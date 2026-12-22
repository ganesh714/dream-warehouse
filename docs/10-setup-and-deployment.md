# 10. Setup and deployment

[Documentation index](../README.md#documentation)

## 10.1 Local installation

Requirements: Python 3.12 and Node.js 22. All commands are executed from the repository root.

```bash
pip install -r requirements.txt

cd frontend
npm install
npm run build
cd ..

python -m uvicorn backend.main:app --port 8000
```

The application is available at http://127.0.0.1:8000. The frontend must be built before the service is started.

## 10.2 Container

```bash
docker build -t dream-warehouse .
docker run -p 8000:8000 dream-warehouse
```

## 10.3 Frontend development

The service must be running on port 8000. The development server forwards API requests to it.

```bash
cd frontend
npm run dev
```

The development version is available at http://localhost:5173.

## 10.4 Tests

| Command | Coverage | Running service required |
| --- | --- | --- |
| `python -m tests.test_warehouse` | Simulator rules | No |
| `python -m tests.test_contract` | Model output format and determinism | No |
| `python -m tests.test_api` | Endpoints and scenarios | Yes |

A deployed instance is tested by passing its address:

```bash
python -m tests.test_api https://example.com
```

## 10.5 Deployment

The application can be deployed on any platform that supports container builds.

| Setting | Value |
| --- | --- |
| Build | `Dockerfile` in the repository root |
| Port | Environment variable `PORT`, default 8000 |
| Health check | `/health` |
| Memory | 512 MB recommended |
| Processes | One |

Verification after deployment:

1. `/health` reports the model version `onnx-v1`.
2. The API tests pass for the public address.
3. The Busy crossing scenario reaches the goal after 20 moves.

## 10.6 Troubleshooting

| Symptom | Cause | Resolution |
| --- | --- | --- |
| "Not Found" on the start page | Frontend not built before start | Build the frontend and restart the service |
| Session no longer available | Service was restarted | Select Reset |
| Long response time | Insufficient CPU capacity | Assign more CPU capacity |
| Stand-in model notice | Incorrect `world_model/` package | Restore the package from the repository |
