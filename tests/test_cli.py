"""tradeguard-check, the terminal version of a trade check (#19)."""

import pytest

from tradeguard.cli import main

TRADE = ["--instrument", "NIFTY 24000 CE", "--kind", "option", "--side", "buy", "--entry", "120"]


def answers(*replies):
    it = iter(replies)
    return lambda prompt: next(it)


def test_flags_give_a_verdict_and_the_trader_confirms(tmp_path, capsys):
    code = main(
        [*TRADE, "--quantity", "75", "--stop-loss", "100", "--data-dir", str(tmp_path)], answers("I decide")
    )
    out = capsys.readouterr().out
    assert code == 0
    assert "OK" in out and "Risk ₹1,500" in out
    assert "you decide" in out and "never places orders" in out


def test_missing_details_are_asked_for(tmp_path, capsys):
    code = main(
        ["--data-dir", str(tmp_path), "--yes"], answers("NIFTY DEC FUT", "future", "sell", "24000", "75", "")
    )
    out = capsys.readouterr().out
    assert code == 0
    assert "BREAKS A RULE" in out and "No stop-loss on a futures trade" in out


def test_a_bad_number_is_asked_again(tmp_path, capsys):
    replies = answers("abc", "75", "100")
    assert main([*TRADE, "--data-dir", str(tmp_path), "--yes"], replies) == 0
    assert "Please enter a number." in capsys.readouterr().out


def test_not_confirming_places_nothing(tmp_path, capsys):
    code = main(
        [*TRADE, "--quantity", "75", "--stop-loss", "100", "--data-dir", str(tmp_path)], answers("no")
    )
    assert code == 1
    assert "Nothing was placed" in capsys.readouterr().out


def test_a_refused_trade_says_why(tmp_path, capsys):
    code = main(
        [*TRADE, "--quantity", "70", "--lot-size", "75", "--stop-loss", "100", "--data-dir", str(tmp_path)]
    )
    assert code == 2
    assert "NOT CHECKED" in capsys.readouterr().out


def test_open_positions_can_come_from_a_kite_positions_file(tmp_path, capsys):
    from importlib.resources import files

    sample = files("tradeguard").joinpath("sample_positions.json")
    (tmp_path / "rules.json").write_text('{"capital": 100000, "max_open_positions": 2}', encoding="utf-8")
    args = [*TRADE, "--quantity", "75", "--stop-loss", "100", "--positions-file", str(sample)]
    assert main([*args, "--data-dir", str(tmp_path), "--yes"]) == 0
    assert "You have 2 open F&O position(s); your limit is 2." in capsys.readouterr().out


def test_every_cli_check_lands_in_the_check_log(tmp_path):
    from tradeguard.service import TradeGuard

    main([*TRADE, "--quantity", "75", "--stop-loss", "100", "--data-dir", str(tmp_path), "--yes"])
    log = TradeGuard(data_dir=tmp_path).check_log()
    assert len(log) == 1 and log[0]["verdict"] == "OK"


@pytest.mark.parametrize("flag", ["--help"])
def test_help_works(flag, capsys):
    with pytest.raises(SystemExit):
        main([flag])
    assert "tradeguard-check" in capsys.readouterr().out
