const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

// Conectar à base de dados
const dbPath = path.join(__dirname, 'database', 'office_quest.db');
const db = new sqlite3.Database(dbPath);

// Ler e executar o schema de autenticação
const authSchema = fs.readFileSync(path.join(__dirname, 'database', 'auth_schema.sql'), 'utf8');

console.log('🔄 A aplicar schema de autenticação...');

// Executar as queries do schema
const queries = authSchema.split(';').filter(query => query.trim());

db.serialize(() => {
    queries.forEach((query, index) => {
        if (query.trim()) {
            db.run(query, (err) => {
                if (err) {
                    console.error(`❌ Erro na query ${index + 1}:`, err.message);
                } else {
                    console.log(`✅ Query ${index + 1} executada com sucesso`);
                }
            });
        }
    });
    
    // Verificar se as tabelas foram criadas
    db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
        if (err) {
            console.error('❌ Erro ao verificar tabelas:', err.message);
        } else {
            console.log('\n📋 Tabelas na base de dados:');
            tables.forEach(table => {
                console.log(`  - ${table.name}`);
            });
        }
        
        // Fechar a ligação
        db.close((err) => {
            if (err) {
                console.error('❌ Erro ao fechar base de dados:', err.message);
            } else {
                console.log('\n✅ Schema de autenticação aplicado com sucesso!');
            }
        });
    });
});