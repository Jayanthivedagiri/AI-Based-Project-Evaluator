import requests

BASE_URL = "http://127.0.0.1:8000/api"

def run_tests():
    print("1. Testing Health Endpoint...")
    res = requests.get(f"{BASE_URL}/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    print("✓ Health check passed:", res.json())

    print("\n2. Testing Evaluator Login...")
    login_payload = {
        "email": "evaluator@university.edu",
        "password": "evaluator123"
    }
    res = requests.post(f"{BASE_URL}/auth/login", json=login_payload)
    assert res.status_code == 200, f"Login failed: {res.text}"
    token_data = res.json()
    token = token_data["access_token"]
    print(f"✓ Login successful as: {token_data['user']['name']} (Role: {token_data['user']['role']})")

    headers = {"Authorization": f"Bearer {token}"}

    print("\n3. Testing Projects List...")
    res = requests.get(f"{BASE_URL}/projects", headers=headers)
    assert res.status_code == 200, f"Projects fetch failed: {res.text}"
    projects = res.json()
    print(f"✓ Retrieved {len(projects)} demo projects from MongoDB.")

    # Find flagship project
    flagship = next((p for p in projects if "Plant Disease" in p["title"]), projects[0])
    pid = flagship["id"]
    print(f"✓ Flagship Project: '{flagship['title']}' (ID: {pid})")
    print(f"  - Questions Count: {flagship['questions_count']}")
    print(f"  - Missing Count: {flagship['missing_count']}")
    print(f"  - Inconsistencies Count: {flagship['inconsistencies_count']}")

    print("\n4. Testing 20-Field Component Analysis Retrieval...")
    res = requests.get(f"{BASE_URL}/projects/{pid}/analysis", headers=headers)
    assert res.status_code == 200, f"Analysis fetch failed: {res.text}"
    analysis = res.json()
    print("✓ Analysis retrieved successfully:")
    print(f"  - Objective: {analysis['objective']}")
    print(f"  - Technologies: {analysis['technologies']}")
    print(f"  - Algorithms: {analysis['algorithms']}")
    print(f"  - Dataset Size: {analysis['dataset_size']}")

    print("\n5. Testing Question Listing & Filter...")
    res = requests.get(f"{BASE_URL}/projects/{pid}/questions", headers=headers)
    assert res.status_code == 200, f"Questions fetch failed: {res.text}"
    questions = res.json()
    print(f"✓ Retrieved {len(questions)} categorized questions.")
    first_q = questions[0]
    print(f"  - Sample Q: '{first_q['question']}'")
    print(f"  - Category: {first_q['category']}, Priority: {first_q['priority']}, Difficulty: {first_q['difficulty']}")

    print("\n6. Testing Consistency Checker...")
    res = requests.get(f"{BASE_URL}/projects/{pid}/consistency", headers=headers)
    assert res.status_code == 200, f"Consistency check failed: {res.text}"
    consistency_items = res.json()
    print(f"✓ Retrieved {len(consistency_items)} cross-modal discrepancy items.")
    if consistency_items:
        c = consistency_items[0]
        print(f"  - Discrepancy: {c['description']}")
        print(f"  - Verification Question: '{c['verification_question']}'")

    print("\n7. Testing Jargon Explainer for Evaluator...")
    res = requests.post(f"{BASE_URL}/explain-term", json={"term": "CNN"})
    assert res.status_code == 200, f"Explainer failed: {res.text}"
    expl = res.json()
    print(f"✓ Explainer for '{expl['term']}': {expl['explanation'][:90]}...")
    print(f"  - Evaluator tip: {expl.get('evaluator_tip')}")

    print("\n8. Testing Review Save & PDF Export...")
    review_payload = {
        "status": "In Progress",
        "general_notes": "Student demonstrated robust knowledge of CNN architecture.",
        "technical_observations": "Accuracy disparity clarified during oral questioning.",
        "questions_asked": [first_q["question"]],
        "follow_up": "Provide class distribution plot.",
        "final_feedback": "Commendable project defense.",
        "overall_sentiment": "Positive"
    }
    res = requests.post(f"{BASE_URL}/projects/{pid}/review", headers=headers, json=review_payload)
    assert res.status_code == 200, f"Review save failed: {res.text}"
    print("✓ Review saved successfully.")

    res = requests.get(f"{BASE_URL}/projects/{pid}/review/export-pdf", headers=headers)
    assert res.status_code == 200, f"PDF export failed: {res.text}"
    assert len(res.content) > 1000, "PDF size too small"
    print(f"✓ PDF Evaluation Report generated successfully ({len(res.content)} bytes).")

    print("\n=======================================================")
    print("🎉 ALL BACKEND & DATABASE WORKFLOW TESTS PASSED 100%!")
    print("=======================================================")

if __name__ == "__main__":
    run_tests()
