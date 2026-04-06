"""Generate books and configs for Bottle Flip Challenge."""

from gamestate import GameState
from game_config import GameConfig
from src.state.run_sims import create_books
from src.write_data.write_configs import generate_configs

if __name__ == "__main__":
    # RGS / publish_files expect books as zstd jsonl (see docs/rgs_docs/data_format.md and index.json "events").
    # Set compression = False only for local debugging; then books land under library/books/*.json and
    # books_base.jsonl.zst in publish_files will be missing until you run with compression True.
    num_threads = 1
    # >= num_sims so one batch → one RTP line in the log (easier to read).
    batching_size = 200_000
    compression = True
    profiling = False

    num_sim_args = {
        "base": int(1e5),
    }

    run_conditions = {"run_sims": True}

    config = GameConfig()
    gamestate = GameState(config)

    if run_conditions["run_sims"]:
        create_books(
            gamestate,
            config,
            num_sim_args,
            batching_size,
            num_threads,
            compression,
            profiling,
        )
    generate_configs(gamestate)
