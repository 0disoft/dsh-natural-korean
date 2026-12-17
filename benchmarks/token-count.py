import json, sys
from tokenizers import Tokenizer

tokenizer = Tokenizer.from_file(sys.argv[1])
for line in sys.stdin:
    data = json.loads(line)
    data["tokens"] = len(tokenizer.encode(data.pop("text"), add_special_tokens=False).ids)
    print(data)
    assert data["tokens"] <= {"경량": 200, "기본": 400, "상세": 800}[data["mode"]]
