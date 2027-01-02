from core.tailor_schemas import Answer, Edit, Entry, Line, ResumeDoc, Section
from core.verify import verify_edit


def _make_doc() -> ResumeDoc:
    return ResumeDoc(
        name="Meera Deshmukh",
        contact=["meera@example.com", "Pune, India"],
        sections=[
            Section(
                id="s1",
                kind="summary",
                title="Professional Summary",
                entries=[
                    Entry(
                        id="e1",
                        lines=[Line(id="l1", text="Backend engineer with 4 years of experience in Python.")],
                    )
                ],
            ),
            Section(
                id="s2",
                kind="skills",
                title="Technical Skills",
                entries=[
                    Entry(id="e2", lines=[Line(id="l2", text="Python, C++, .NET, CI/CD, PostgreSQL")]),
                ],
            ),
            Section(
                id="s3",
                kind="experience",
                title="Work Experience",
                entries=[
                    Entry(
                        id="e3",
                        heading="Software Engineer II, FinLedger",
                        meta="2023 - Present",
                        lines=[
                            Line(id="l3", text="Maintained settlement APIs in Python handling 40k daily transactions."),
                            Line(id="l4", text="Helped build billing scripts using SQL."),
                        ],
                    )
                ],
            ),
        ],
    )


def test_clean_rewrite_is_verified():
    doc = _make_doc()
    edit = Edit(
        id="ed1",
        op="rewrite",
        target_id="l3",
        new_text="Maintained Python settlement APIs handling 40k daily transactions.",
    )
    checked = verify_edit(doc, edit)
    assert checked.status == "verified"
    assert checked.flags == []


def test_new_number_and_percent_flagged():
    doc = _make_doc()
    edit = Edit(
        id="ed2",
        op="rewrite",
        target_id="l3",
        new_text="Maintained Python settlement APIs handling 40k daily transactions with 99.9% uptime and 20% faster response.",
    )
    checked = verify_edit(doc, edit)
    assert checked.status == "needs_review"
    nums = {f.value for f in checked.flags if f.code == "number"}
    assert "99.9%" in nums
    assert "20%" in nums


def test_new_tool_and_special_tokens_flagged():
    doc = _make_doc()
    edit = Edit(
        id="ed3",
        op="rewrite",
        target_id="l3",
        new_text="Maintained settlement APIs in Python, C++, .NET, CI/CD and Kubernetes.",
    )
    checked = verify_edit(doc, edit)
    assert checked.status == "needs_review"
    terms = {f.value.lower() for f in checked.flags if f.code == "term"}
    # l3 does NOT contain C++, .NET, CI/CD, or Kubernetes (they are only in skills or nowhere)
    assert "c++" in terms
    assert ".net" in terms
    assert "ci/cd" in terms
    assert "kubernetes" in terms


def test_strength_words_flagged_when_missing():
    doc = _make_doc()
    edit = Edit(
        id="ed4",
        op="rewrite",
        target_id="l4",
        new_text="Led and architected scalable billing scripts using SQL.",
    )
    checked = verify_edit(doc, edit)
    assert checked.status == "needs_review"
    strengths = {f.value for f in checked.flags if f.code == "strength"}
    assert {"led", "architected", "scalable"} <= strengths


def test_answer_backed_fact_allowed_only_when_has_it_true():
    doc = _make_doc()
    ans_yes = Answer(id="a1", skill="Redis", has_it=True, detail="Used Redis caching reducing latency by 30%")
    ans_no = Answer(id="a2", skill="Kafka", has_it=False, detail="Kafka mentioned in JD only")

    edit_ok = Edit(
        id="ed5",
        op="rewrite",
        target_id="l3",
        new_text="Maintained Python settlement APIs handling 40k daily transactions with Redis caching reducing latency by 30%.",
        answer_ids=["a1"],
    )
    checked_ok = verify_edit(doc, edit_ok, answers=[ans_yes, ans_no])
    assert checked_ok.status == "verified"
    assert checked_ok.flags == []

    edit_bad = Edit(
        id="ed6",
        op="rewrite",
        target_id="l3",
        new_text="Maintained Python settlement APIs with Kafka.",
        answer_ids=["a2"],
    )
    checked_bad = verify_edit(doc, edit_bad, answers=[ans_yes, ans_no], jd_terms=["Kafka"])
    assert checked_bad.status == "needs_review"
    assert any(f.code == "term" and f.value.lower() == "kafka" for f in checked_bad.flags)


def test_jd_only_term_flagged():
    doc = _make_doc()
    edit = Edit(
        id="ed7",
        op="rewrite",
        target_id="l4",
        new_text="Built billing scripts using SQL and Terraform.",
    )
    checked = verify_edit(doc, edit, jd_terms=["terraform", "sql"])
    assert checked.status == "needs_review"
    terms = {f.value.lower() for f in checked.flags if f.code == "term"}
    assert "terraform" in terms
    assert "sql" not in terms


def test_summary_rewrite_allows_whole_resume():
    doc = _make_doc()
    edit = Edit(
        id="ed8",
        op="rewrite",
        target_id="l1",
        new_text="Backend engineer with 4 years of experience in Python, C++, .NET and CI/CD.",
    )
    checked = verify_edit(doc, edit)
    assert checked.status == "verified"
    assert checked.flags == []


def test_placeholder_flagged_without_double_flagging_numbers():
    doc = _make_doc()
    edit = Edit(
        id="ed9",
        op="rewrite",
        target_id="l4",
        new_text="Built billing scripts using SQL, cutting manual work by [add metric: e.g. 25%].",
    )
    checked = verify_edit(doc, edit)
    assert checked.status == "needs_review"
    placeholders = [f.value for f in checked.flags if f.code == "placeholder"]
    assert placeholders == ["[add metric: e.g. 25%]"]
    assert not any(f.code == "number" for f in checked.flags)


def test_remove_and_reorder_are_verified():
    doc = _make_doc()
    assert verify_edit(doc, Edit(id="r1", op="remove", target_id="l4")).status == "verified"
    assert verify_edit(doc, Edit(id="r2", op="reorder", target_id="e3", order=["l4", "l3"])).status == "verified"


def test_lowercase_and_sentence_start_tech_terms_and_number_words_flagged():
    from core.verify import verify_text

    source = "Built a chatbot in Python for 3 teams"

    # Lowercase technical term mid-line
    flags_lower = verify_text("Built a chatbot in Python and kubernetes for 3 teams", source)
    assert any(f.code == "term" and f.value.lower() == "kubernetes" for f in flags_lower)

    # Sentence-start technical term (hyphenated)
    flags_start = verify_text("Kubernetes-based chatbot built in Python for 3 teams", source)
    assert any(f.code == "term" and f.value.lower() == "kubernetes" for f in flags_start)

    # Number words and vague scale
    flags_scale = verify_text("Built a chatbot serving thousands of users across three continents", source)
    num_vals = {f.value.lower() for f in flags_scale if f.code == "number"}
    assert "thousands" in num_vals
    assert "three" in num_vals


def test_number_units_multipliers_and_strength_verbs():
    from core.verify import verify_text

    source = "Built an API in Python for 200 users"

    # Must flag
    flags_10x = verify_text("Built an API in Python, 10x faster", source)
    assert any(f.code == "number" and "10x" in f.value.lower() for f in flags_10x)

    flags_doubled = verify_text("Built an API in Python, doubled throughput", source)
    assert any(f.code == "number" and f.value.lower() == "doubled" for f in flags_doubled)

    flags_200ms = verify_text("Built an API in Python for 200ms latency", source)
    assert any(f.code == "number" and f.value.lower().replace(" ", "") == "200ms" for f in flags_200ms)

    flags_200_ms_space = verify_text("Built an API in Python for 200 ms latency", source)
    assert any(f.code == "number" and f.value.lower().replace(" ", "") == "200ms" for f in flags_200_ms_space)

    flags_spear = verify_text("Spearheaded an API in Python", source)
    assert any(f.code == "strength" and f.value.lower() == "spearheaded" for f in flags_spear)

    # Negative tests: faithful rewrites, spaced units matching attached units, and S3/EC2
    assert verify_text("Built an API in Python for 200 active users", source) == []
    assert verify_text("Built an API with 200 ms latency", "Built an API with 200ms latency") == []
    assert verify_text("Deployed API on S3 and EC2", "Deployed API on S3 and EC2") == []
    # Ordinary rewrites using "transformed" and "drove" must not be flagged as noisy strength verbs
    assert not any(f.code == "strength" for f in verify_text("Transformed API payload format in Python", source))
    assert not any(f.code == "strength" for f in verify_text("Drove API bug fixes in Python", source))


