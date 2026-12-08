PYTHON ?= .venv/bin/python

.PHONY: app pipeline probe cmc test
app:
	npm run dev
pipeline:
	$(PYTHON) -m pipeline.build
probe:
	$(PYTHON) -m pipeline.build --probe
cmc:
	$(PYTHON) -m pipeline.build --cmc
test:
	$(PYTHON) -m pytest -q
	npm test
	npm run typecheck
