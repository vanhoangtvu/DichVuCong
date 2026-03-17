import * as fs from 'fs';
import * as path from 'path';

interface Document {
  id: string;
  content: string;
  metadata?: Record<string, any>;
  embedding?: number[];
}

export class VectorStore {
  private documents: Document[] = [];
  private storePath: string;

  constructor(storePath: string = './data/vector-store.json') {
    this.storePath = storePath;
    this.load();
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magA * magB);
  }

  async addDocument(id: string, content: string, metadata?: Record<string, any>): Promise<void> {
    const embedding = await this.generateEmbedding(content);
    this.documents.push({ id, content, metadata, embedding });
    this.save();
  }

  async search(query: string, topK: number = 3): Promise<Document[]> {
    const queryEmbedding = await this.generateEmbedding(query);
    
    const scored = this.documents.map(doc => ({
      doc,
      score: this.cosineSimilarity(queryEmbedding, doc.embedding!)
    }));

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(item => item.doc);
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    // Simple embedding: character frequency vector (768 dims)
    const vector = new Array(768).fill(0);
    for (let i = 0; i < text.length; i++) {
      const idx = text.charCodeAt(i) % 768;
      vector[idx] += 1;
    }
    const mag = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return vector.map(v => v / (mag || 1));
  }

  private save(): void {
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.storePath, JSON.stringify(this.documents, null, 2));
  }

  private load(): void {
    if (fs.existsSync(this.storePath)) {
      this.documents = JSON.parse(fs.readFileSync(this.storePath, 'utf-8'));
    }
  }

  clear(): void {
    this.documents = [];
    this.save();
  }
}
