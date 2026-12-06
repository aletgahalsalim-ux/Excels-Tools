from app.engine.formulas import parse_refs


def test_parse_local_refs():
    local, cross = parse_refs("=A1+B2*SUM(C1:C10)")
    assert local == ["A1", "B2", "C1:C10"]
    assert cross == []


def test_parse_cross_sheet_refs():
    local, cross = parse_refs("='Balance Sheet'!B2+Assumptions!C3-A1")
    assert cross == ["Balance Sheet!B2", "Assumptions!C3"]
    assert local == ["A1"]


def test_dollar_signs_stripped():
    local, cross = parse_refs("=$A$1+'S1'!$B$2")
    assert local == ["A1"]
    assert cross == ["S1!B2"]


def test_anomalies_detected(broken_model):
    from app.engine.analyzer import analyze_workbook

    result = analyze_workbook(str(broken_model), "broken_model.xlsx")
    types = {a["type"] for a in result["anomalies"]}
    assert "circular_reference" in types
    assert "hardcoded_number" in types
    assert "broken_reference" in types
    assert "dead_formula" in types

    circular_cells = {
        a["cell"] for a in result["anomalies"] if a["type"] == "circular_reference"
    }
    assert circular_cells == {"C3", "C4"}

    hardcoded = [a for a in result["anomalies"] if a["type"] == "hardcoded_number"]
    assert any("12345" in a["detail"] for a in hardcoded)


def test_quoted_sheet_names_are_not_hardcoded_numbers():
    """M1: digits inside a (quoted) sheet name or a text literal are not
    hardcoded numbers — ='Sheet 2'!A1 must NOT warn about "2"."""
    from app.engine.formulas import FormulaInfo, detect_anomalies

    def info(formula: str) -> FormulaInfo:
        local, cross = parse_refs(formula)
        return FormulaInfo(
            sheet_name="S1", cell="A1", formula=formula, local_refs=local, cross_sheet_refs=cross
        )

    grids = {"S1": {"A1": 1, "B2": 2}, "Sheet 2": {"A1": 1}, "Q3 2025": {"B1": 1}}

    for clean in ("='Sheet 2'!A1+B2", "='Q3 2025'!B1", "=Budget2024!C5", '=IF(B2>0,"Q3 2025","")'):
        anomalies = detect_anomalies([info(clean)], grids)
        assert not any(a["type"] == "hardcoded_number" for a in anomalies), clean

    # a genuine hardcoded literal is still detected
    anomalies = detect_anomalies([info("=B2*1.15")], grids)
    assert any(
        a["type"] == "hardcoded_number" and "1.15" in a["detail"] for a in anomalies
    )


def test_clean_model_has_no_anomalies(balanced_model):
    from app.engine.analyzer import analyze_workbook

    result = analyze_workbook(str(balanced_model), "balanced_model.xlsx")
    assert result["anomalies"] == []
    # the cross-sheet formula was captured
    cross = [f for f in result["formulas"] if f["crossSheetRefs"]]
    assert cross and cross[0]["crossSheetRefs"] == ["Balance Sheet!B2"]
