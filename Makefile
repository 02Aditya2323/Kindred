PYTHON ?= .venv/bin/python

.PHONY: app pipeline probe cmc evidence test
app:
	npm run dev
pipeline:
	$(PYTHON) -m pipeline.build
probe:
	$(PYTHON) -m pipeline.build --probe
cmc:
	$(PYTHON) -m pipeline.build --cmc
	$(PYTHON) -m pipeline.evidence
evidence:
	$(PYTHON) -m pipeline.evidence
test:
	$(PYTHON) -m pytest -q
	npm test
	npm run typecheck
