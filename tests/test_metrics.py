import numpy as np

from pipeline.cmc import usd_quote
from pipeline.metrics import adjust_pvalues, cohesion, correlation, matched_test, residualize


def test_residuals_remove_the_market_component():
    market = np.array([-2, -1, 0, 1, 2], dtype=float)
    independent = np.array([1, -2, 2, -2, 1], dtype=float)
    returns = np.array([market * 2 + independent + 7, market * -3 + 2])
    residuals, beta = residualize(returns, market)
    np.testing.assert_allclose(beta, [2, -3])
    np.testing.assert_allclose(residuals[0], independent)
    np.testing.assert_allclose(residuals[1], 0, atol=1e-12)
    np.testing.assert_allclose(residuals @ market, 0, atol=1e-12)


def test_cohesion_excludes_the_diagonal():
    returns = np.array([[1, 2, 3], [2, 4, 6], [5, 4, 3]])
    np.testing.assert_allclose(cohesion(correlation(returns), np.array([0, 1, 2])), -1/3)


def test_matched_null_and_correction():
    matrix = np.full((6, 6), .15)
    np.fill_diagonal(matrix, 1)
    observed, baseline, p, z, interval = matched_test(matrix, np.array([0, 3]), np.array([0, 0, 0, 1, 1, 1]),
                                           np.random.default_rng(33), draws=19)
    assert np.isclose(observed, baseline)
    assert p == 1 and z is None
    np.testing.assert_allclose(interval, [.15, .15])
    np.testing.assert_allclose(adjust_pvalues([.04, .002, .03]), [.04, .006, .04])


def test_published_v3_quote_array_and_legacy_shape():
    usd = {"id": 2781, "symbol": "USD", "market_cap": 10}
    assert usd_quote({"quote": [{"id": 1, "symbol": "BTC"}, usd]}) == usd
    assert usd_quote({"quote": {"USD": usd}}) == usd
    assert usd_quote({}) == {}
