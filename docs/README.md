# ClassPartner Documentation

Welcome to the ClassPartner documentation! This folder contains comprehensive guides for understanding and working with the ClassPartner codebase.

---

## 📚 Documentation Index

### Core Architecture

- **[RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md)** - Complete guide to the RAG (Retrieval-Augmented Generation) system
  - What is RAG and why we use it
  - System architecture and data flow
  - Component breakdown
  - Advanced features (hybrid search, query expansion, re-ranking)
  - Configuration and troubleshooting
  - **Start here** if you want to understand how Q&A works

### Implementation History

- **[RAG_IMPROVEMENTS.md](./RAG_IMPROVEMENTS.md)** - Implementation log of RAG improvements (Phases 1-3)
  - Critical issues identified
  - Phase-by-phase implementation details
  - Before/after comparisons
  - Testing checklist
  - Success metrics
  - **Read this** to understand recent improvements and their impact

---

## 🎯 Quick Navigation

### I want to understand...

| Topic | Document | Section |
|-------|----------|---------|
| **How Q&A works** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "What is RAG?" |
| **System architecture** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "System Architecture" |
| **Data pipeline** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Data Pipeline" |
| **Retrieval process** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Retrieval Pipeline" |
| **File structure** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Components Breakdown" |
| **Hybrid search** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Advanced Features" → "Hybrid Search" |
| **Cross-encoder re-ranking** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Advanced Features" → "Cross-Encoder Re-Ranking" |
| **Configuration options** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Configuration" |
| **Performance metrics** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Performance" |
| **Common issues** | [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) | "Troubleshooting" |
| **Recent improvements** | [RAG_IMPROVEMENTS.md](./RAG_IMPROVEMENTS.md) | All sections |
| **Implementation phases** | [RAG_IMPROVEMENTS.md](./RAG_IMPROVEMENTS.md) | "Implementation Phases" |

---

## 🚀 Getting Started

### For New Contributors

1. **Start with**: [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) - Overview section
2. **Then read**: [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) - System Architecture
3. **Understand**: [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) - Components Breakdown
4. **Review**: [RAG_IMPROVEMENTS.md](./RAG_IMPROVEMENTS.md) - See what was recently improved

### For Debugging Issues

1. **Check**: [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) - Troubleshooting section
2. **Review**: [RAG_IMPROVEMENTS.md](./RAG_IMPROVEMENTS.md) - Testing Checklist
3. **Enable**: Debug logging (instructions in RAG_ARCHITECTURE.md)

### For Understanding Performance

1. **Read**: [RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md) - Performance section
2. **Compare**: [RAG_IMPROVEMENTS.md](./RAG_IMPROVEMENTS.md) - Success Metrics
3. **Optimize**: Configuration options (RAG_ARCHITECTURE.md)

---

## 🔑 Key Concepts

### RAG System Components

```
Audio Input → Transcription → Segmentation → Embedding → Storage (Memory + Disk)
                                                              ↓
User Question → Query Expansion → Hybrid Search → Re-Ranking → Context → LLM → Answer
```

### Technology Stack

- **Embeddings**: `bge-small-en-v1.5` (Xenova, local)
- **Re-ranker**: `ms-marco-MiniLM-L-6-v2` (cross-encoder)
- **Search**: Hybrid (Vector + BM25)
- **Storage**: SQLite + In-Memory
- **LLM**: Gemini 2.5 Flash (primary) + OpenAI (backup)

### Performance Highlights

- **Retrieval Success**: >95% (all lecture lengths)
- **Formula Retrieval**: >90% (hybrid search)
- **Context Relevance**: >85% (contextual expansion)
- **Latency**: ~850-1500ms per query
- **Memory**: ~130MB for 50k segments + models

---

## 📖 Additional Resources

### External Documentation

- [Xenova Transformers](https://github.com/xenova/transformers.js) - Local embedding models
- [Better SQLite3](https://github.com/WiseLibs/better-sqlite3) - Database library
- [Electron IPC](https://www.electronjs.org/docs/latest/tutorial/ipc) - Inter-process communication

### Research Papers

- **RAG**: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (Lewis et al., 2020)
- **BM25**: "The Probabilistic Relevance Framework: BM25 and Beyond" (Robertson & Zaragoza, 2009)
- **Cross-Encoders**: "Sentence-BERT" (Reimers & Gurevych, 2019)

---

## 🤝 Contributing

When working on the RAG system:

1. **Understand** the architecture first (read RAG_ARCHITECTURE.md)
2. **Document** changes in RAG_IMPROVEMENTS.md
3. **Test** retrieval accuracy before and after
4. **Benchmark** latency impact
5. **Update** both documents with your changes

---

## 📝 Document Maintenance

| Document | Last Updated | Status |
|----------|--------------|--------|
| RAG_ARCHITECTURE.md | 2025-12-21 | ✅ Production-Ready |
| RAG_IMPROVEMENTS.md | 2025-12-21 | ✅ All Phases Complete |

---

**Questions?** Open an issue or refer to the troubleshooting sections in the docs above.
