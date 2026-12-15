use webcore::{structure, structure_kinds, structure_texts};

#[test]
fn structure_as_json_lists_edges_in_drawing_order() {
    let s: serde_json::Value = serde_json::from_str(&structure("hierarchical", 1)).unwrap();
    assert_eq!(s["n"], 625);
    let edges = s["edges"].as_array().unwrap();
    assert_eq!(edges.len(), 2 * 2226);
    // drawn dot by dot: the first module (dots 0-4) comes first
    assert!(edges[..20].iter().all(|v| v.as_u64().unwrap() < 5));
    assert_eq!(s["facts"]["max_degree"], 340);
    assert!(s["charts"]["degree"]["points"].as_array().unwrap().len() > 3);
    assert_eq!(s["charts"]["clustering"]["log_x"], true);
}

#[test]
fn kinds_and_texts_as_json() {
    let kinds: Vec<String> = serde_json::from_str(&structure_kinds()).unwrap();
    assert_eq!(
        kinds,
        ["random", "small-world", "scale-free", "hierarchical"]
    );
    for lang in ["de", "en"] {
        let t: serde_json::Value = serde_json::from_str(&structure_texts(lang)).unwrap();
        assert_eq!(t.as_array().unwrap().len(), 4);
        assert!(
            t[0]["where"].as_str().is_some_and(|s| !s.is_empty()),
            "{lang}"
        );
    }
}

#[test]
#[should_panic(expected = "unknown structure")]
fn rejects_unknown_structures() {
    structure("lattice", 1);
}
