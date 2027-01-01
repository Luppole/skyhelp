import pytest

from backend.utils.calculators import (
    DUNGEON_XP_TABLE,
    SKILL_NAMES,
    analyze_bazaar,
    analyze_profile,
    list_prices,
    skill_xp_table,
    xp_to_level,
)


def product(buy, sell, moving=5000):
    return {"quick_status": {
        "buyPrice": buy, "sellPrice": sell,
        "buyMovingWeek": moving, "sellMovingWeek": moving,
    }}


@pytest.mark.parametrize(("skill", "xp", "level"), [
    ("farming", 111_672_425, 60),
    ("farming", 111_672_424, 59),
    ("fishing", 10**9, 50),
    ("runecrafting", 94_450, 25),
    ("social", 272_800, 25),
])
def test_skill_levels(skill, xp, level):
    assert xp_to_level(xp, skill_xp_table(skill))[0] == level


def test_catacombs_goes_to_level_50():
    assert xp_to_level(569_809_640, DUNGEON_XP_TABLE) == (50, 100.0)


def test_flips_need_volume_and_margin():
    raw = {"products": {
        "GOOD": product(200, 100),
        "QUIET": product(200, 100, moving=10),
        "THIN": product(100.5, 100),
        "EMPTY": product(0, 0),
    }}
    flips = analyze_bazaar(raw)
    assert [flip["item_id"] for flip in flips] == ["GOOD"]
    assert flips[0]["profit_per_item"] == 97.5


def test_prices_list_every_product():
    raw = {"products": {"THIN": product(100.5, 100), "EMPTY": product(0, 0)}}
    assert {item["item_id"] for item in list_prices(raw)} == {"THIN", "EMPTY"}


@pytest.mark.parametrize("member", [
    {"player_data": {"experience": {"SKILL_FARMING": 50}}, "currencies": {"coin_purse": 12}},
    {"experience_skill_farming": 50, "coin_purse": 12},
])
def test_profile_reads_old_and_new_api_formats(member):
    profile = analyze_profile({"members": {"abc": member}}, "a-b-c")
    assert set(profile["skills"]) == set(SKILL_NAMES)
    assert profile["skills"]["farming"]["level"] == 1
    assert profile["purse"] == 12


def test_profile_without_the_player():
    assert "error" in analyze_profile({"members": {}}, "abc")
