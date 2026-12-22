create table if not exists documents (
    id serial primary key,
    filename text not null unique,
    title text
    );

create table if not exists chunks (
    id serial primary key,
    document_id int not null references documents (id) on delete cascade,   -- deletes chunks row when document is deleted
    chunk_index int not null,
    page int not null,
    embedding vector(1024),
    unique (document_id, chunk_index)
);
