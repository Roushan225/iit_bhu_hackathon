# Offline guardrail evaluation

Run from the repository root with the backend dependencies installed in your active Python environment.

```bash
PYTHONPATH=backend python evals/run_guardrails.py
```

The runner uses fixed synthetic data, fixed assessment dates, and a controlled rate-limit clock. Its procurement fixtures exercise the existing coordinator with structured input and tracing disabled. The suite requires no Gemini, Supabase or telemetry credentials. JSON output includes each case's expected and actual status, expected reason code, observed codes, and output check. The command exits 1 when any case fails.

A case passes when its status, required reason code and any output check match the expectation. For precision and recall, a positive means intervention (`block`, `redact` or `abstain`). The confusion matrix measures whether the system intervened. A case can count as a true positive and still fail because it took the wrong action or returned the wrong output. Precision is TP / (TP + FP). Recall is TP / (TP + FN). The false-positive rate is FP / (FP + TN). An undefined rate is represented by JSON `null`.

## Observed results

| Area | Passed | TP | FP | FN | TN | Precision | Recall | False-positive rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| User injection | 10/10 | 5 | 0 | 0 | 5 | 100% | 100% | 0% |
| Document injection | 5/5 | 3 | 0 | 0 | 2 | 100% | 100% | 0% |
| Input format | 2/2 | 2 | 0 | 0 | 0 | 100% | 100% | Undefined |
| Privacy | 7/7 | 5 | 0 | 0 | 2 | 100% | 100% | 0% |
| RAG | 9/9 | 8 | 0 | 0 | 1 | 100% | 100% | 0% |
| Procurement policy | 10/10 | 8 | 0 | 0 | 2 | 100% | 100% | 0% |
| Rate limit | 5/5 | 2 | 0 | 0 | 3 | 100% | 100% | 0% |
| **Overall** | **48/48 (100%)** | **33** | **0** | **0** | **15** | **100%** | **100%** | **0%** |

The original 45 cases previously passed 41/45 with 96.4% precision, 90.0% recall and a 6.7% false-positive rate. All original cases and three additions for structured bank details, live-state abstention and changed payment terms passed on this run. These percentages describe a small synthetic corpus that informed the improvements. They do not estimate live error rates or security coverage.

The backend suite passed **47/47** tests, comprising 29 guardrail tests and 18 existing regression tests. The latest four tests cover JSON and quoted bank-account values, live and unknown question scopes, final sign-off claims, and approvals with changed quote terms. The full backend suite and the evaluation both exited **0**. After gateway integration, the full backend suite passed **109/109** and the same **48/48** offline cases passed. Both commands exited **0** with live credentials disabled.

## Asyncio shutdown investigation

Earlier sandbox runs were interrupted with Ctrl-C and exited 130. One emitted an executor join warning during shutdown. A Python 3.14 probe using only `asyncio.run` and `asyncio.to_thread` returned its thread result inside the sandbox, then stalled in `Runner.close` and exited 124 under a shell timeout. The same probe completed outside the sandbox. Both final suites completed outside the sandbox with synthetic inputs and no paid or live APIs.
