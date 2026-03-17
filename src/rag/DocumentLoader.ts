import * as fs from 'fs';
import * as path from 'path';
import { VectorStore } from './VectorStore';

export class DocumentLoader {
  private vectorStore: VectorStore;

  constructor(vectorStore: VectorStore) {
    this.vectorStore = vectorStore;
  }

  async loadFromDirectory(dirPath: string): Promise<void> {
    const files = this.getAllFiles(dirPath);
    
    for (const file of files) {
      const ext = path.extname(file).toLowerCase();
      if (['.txt', '.md', '.json'].includes(ext)) {
        const content = fs.readFileSync(file, 'utf-8');
        const chunks = this.chunkText(content, 500);
        
        for (let i = 0; i < chunks.length; i++) {
          await this.vectorStore.addDocument(
            `${path.basename(file)}_chunk_${i}`,
            chunks[i],
            { source: file, chunkIndex: i }
          );
        }
      }
    }
  }

  async loadFromText(text: string, id: string): Promise<void> {
    const chunks = this.chunkText(text, 500);
    for (let i = 0; i < chunks.length; i++) {
      await this.vectorStore.addDocument(
        `${id}_chunk_${i}`,
        chunks[i],
        { source: id, chunkIndex: i }
      );
    }
  }

  private chunkText(text: string, chunkSize: number): string[] {
    const chunks: string[] = [];
    const sentences = text.split(/[.!?\n]+/).filter(s => s.trim());
    
    let currentChunk = '';
    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > chunkSize && currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk += (currentChunk ? '. ' : '') + sentence;
      }
    }
    if (currentChunk) chunks.push(currentChunk.trim());
    
    return chunks;
  }

  private getAllFiles(dirPath: string): string[] {
    const files: string[] = [];
    const items = fs.readdirSync(dirPath);
    
    for (const item of items) {
      const fullPath = path.join(dirPath, item);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        files.push(...this.getAllFiles(fullPath));
      } else {
        files.push(fullPath);
      }
    }
    
    return files;
  }
}
