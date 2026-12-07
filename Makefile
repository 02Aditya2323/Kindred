PYTHON ?= .venv/bin/python

.PHONY: app pipeline probe test
app:
	npm run dev
pipeline:
	$(PYTHON) -m pipeline.build
probe:
	$(PYTHON) -m pipeline.build --probe
test:
	$(PYTHON) -m pytest -q
	npm test
	npm run typecheck
