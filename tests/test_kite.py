"""Reading Kite position data into TradeGuard inputs (#17), with the offline sample."""

import pytest

from tradeguard.kite import count_open_fno_positions, load_positions, realised_fno_pnl


def test_the_offline_sample_counts_only_open_fno_positions():
    sample = load_positions()
    assert count_open_fno_positions(sample) == 2  # the closed position and the stock don't count
    assert realised_fno_pnl(sample) == -1350


def test_a_bare_positions_object_works_too():
    assert count_open_fno_positions({"net": [{"exchange": "BFO", "quantity": -20}]}) == 1


def test_something_that_is_not_position_data_is_refused_clearly():
    with pytest.raises(ValueError, match="doesn't look like Kite position data"):
        count_open_fno_positions({"holdings": []})
