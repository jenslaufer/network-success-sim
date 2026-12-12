use webcore::{Sim, laws, metric_ids, story, texts};

#[test]
fn grows_to_the_ba_edge_count() {
    let mut s = Sim::new("ba", 100, 2, 1);
    while !s.step(7) {}
    assert_eq!(s.n_nodes(), 100);
    // seed clique of 3 + 2 per newcomer
    assert_eq!(s.edges().len(), 2 * (3 + 97 * 2));
    assert_eq!(s.degrees().iter().sum::<u32>() as usize, s.edges().len());
}

#[test]
fn birth_is_the_arrival_step() {
    let mut s = Sim::new("ba", 20, 2, 1);
    while !s.step(100) {}
    let birth = s.birth();
    assert!(birth[..3].iter().all(|&b| b == 0));
    assert!(birth.windows(2).all(|w| w[0] <= w[1]));
}

#[test]
fn fitness_only_varies_in_the_fitness_model() {
    let mut ba = Sim::new("ba", 50, 2, 1);
    let mut fit = Sim::new("fitness", 50, 2, 1);
    while !ba.step(100) | !fit.step(100) {}
    assert!(ba.fitness().iter().all(|&f| f == 1.0));
    assert!(fit.fitness().iter().any(|&f| f < 1.0));
}

#[test]
fn er_starts_with_all_nodes_and_no_edges() {
    let s = Sim::new("er", 50, 2, 1);
    assert_eq!((s.n_nodes(), s.edges().len()), (50, 0));
}

#[test]
fn json_for_the_panel() {
    let mut s = Sim::new("fitness", 80, 2, 1);
    while !s.step(100) {}
    let ids: Vec<String> = serde_json::from_str(&metric_ids()).unwrap();
    let texts: serde_json::Value = serde_json::from_str(&texts("en")).unwrap();
    for id in &ids {
        assert!(texts[id]["everyday"]["fitness"].is_string(), "{id}");
        assert!(texts[id]["understand"]["axes"].is_array(), "{id}");
        let facts: serde_json::Value = serde_json::from_str(&s.facts(id, "de")).unwrap();
        assert!(
            facts.as_object().unwrap().values().all(|v| v.is_string()),
            "{id}"
        );
        let series: serde_json::Value = serde_json::from_str(&s.series(id)).unwrap();
        assert!(series["points"].is_array(), "{id}");
    }
}

#[test]
fn laws_as_json() {
    let laws: serde_json::Value = serde_json::from_str(&laws("de")).unwrap();
    assert_eq!(laws.as_array().unwrap().len(), 5);
    assert!(laws[3]["here"].is_null());
}

/// English numbers use a decimal point: "4.0", not "4,0".
#[test]
fn facts_follow_the_language() {
    let mut s = Sim::new("ba", 300, 2, 1);
    while !s.step(100) {}
    let mean = |lang| {
        let f: serde_json::Value = serde_json::from_str(&s.facts("degree", lang)).unwrap();
        f["mean"].as_str().unwrap().to_string()
    };
    assert_eq!((mean("de"), mean("en")), ("4,0".into(), "4.0".into()));
}

#[test]
#[should_panic(expected = "unknown model")]
fn rejects_unknown_models() {
    Sim::new("ws", 10, 2, 1);
}

#[test]
fn story_as_json() {
    let story: serde_json::Value = serde_json::from_str(&story("en")).unwrap();
    let chapters = story.as_array().unwrap();
    assert_eq!(chapters.len(), 6);
    assert_eq!(chapters[0]["model"], "ba");
    assert_eq!(chapters[0]["metric"], "degree");
    assert!(chapters[5]["metric"].is_null());
    assert!(chapters.iter().all(|c| c["source"].is_string()));
}

#[test]
fn everyday_and_laws_carry_takeaways() {
    let texts: serde_json::Value = serde_json::from_str(&texts("de")).unwrap();
    assert!(texts["degree"]["everyday"]["takeaway"]["fitness"].is_string());
    assert!(texts["degree"]["everyday"]["compare"].is_string());
    let laws: serde_json::Value = serde_json::from_str(&laws("de")).unwrap();
    assert!(laws[0]["short"].is_string() && laws[0]["takeaway"].is_string());
    assert!(laws[4]["source"].is_string());
}
