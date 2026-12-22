import os
from pathlib import Path

import psycopg
from pypdf import PdfReader

DOCS_DIR = Path("data/docs")
CHUNK_SIZE = 1000
OVERLAP = 200

def chunk_text(text: str, size: int = CHUNK_SIZE, overlap: int = OVERLAP) -> list[str]:
    text = "".join(text.split())
    chunks = []
    start = 0
    while start < len(text):
        end = start + size
        chunks.append(text[start:end])
        if end >= len(text):
            break
        start = end - overlap
    return chunks

def main():
    pdfs = sorted(DOCS_DIR.glob("*pds"))
    if not pdfs:
        raise SystemExit(f"No PDFs found in {DOCS_DIR}")

    with psycopg.connect(
        host = "localhost",
        port = 5432,
        dbname = "water",
        user = "water",
        password = os.environ["DB_PASSWORD"],
    ) as conn, conn.cursor() as cur:
        for pdf in pdfs:
            reader = PdfReader(pdf)
            cur.execute(
                """
                    INSERT INTO documents (filename, title)
                    VALUES (%s, %s)
                    ON CONFLICT (filename) DO UPDATE SET title = EXCLUDED.title
                    RETURNING id
                    """,
                (pdf.name, pdf.stem)
            )
            row = cur.fetchone()
            if row is None:
                raise RuntimeError(f"Could not save document {pdf.name}")

            doc_id = row[0]

            cur.execute("DELETE FROM chunks WHERE document_id = %s", (doc_id,))

            index = 0
            empty_pages = 0
            for page_number, page in enumerate(reader.pages, start=1):
                text = (page.extract_text() or "").replace("\x00", "")
                if not text.strip():
                    empty_pages +=1
                    continue
                for piece in chunk_text(text):
                    cur.execute(
                        """
                        INSERT INTO chunks (document_id, chunk_index, page, content)
                        VALUES (%s, %s, %s, %s)
                        """,
                        (doc_id, index, page_number, piece),
                    )
                    index += 1

            print(
                f"{pdf.name}: {len(reader.pages)} pages, "
                f"{index} chunks, {empty_pages} pages with no text"
            )


if __name__ == "__main__":
    main()
