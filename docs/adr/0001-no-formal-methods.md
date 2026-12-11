# No TLA+, proof assistants or SMT solvers

Seek is a single-user, offline-first client with no distributed protocol, so TLA+, proof assistants (Lean, Coq) and SMT solvers (Z3) are not used. The plan in #50 covers its one concurrent flow, upload, with a compiler-checked state type and a model-based test, and its contracts with runtime assertions. Revisit if background sync between devices is ever built.
