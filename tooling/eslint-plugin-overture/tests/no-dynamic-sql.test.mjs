import rule from '../rules/no-dynamic-sql.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('no-dynamic-sql', rule, {
  valid: [
    "query('SELECT id FROM films WHERE id = ?', [id]);",
    'query<Film>(`SELECT id\n  FROM films\n WHERE id = ?`, [id]);',
    "queryMany('SELECT id FROM films WHERE id IN (?)', [ids]);",
    "executeMany('INSERT INTO genres (name, tmdb_genre_id) VALUES ?', [rows], tx);",
    'execute(`UPDATE users SET name = IF(?, ?, name) WHERE id = ?`, params);',
    'db.query(sql, params);',
    'pool.execute(sql, params);',
    'query();',
    'search(`${prefix}%`);',
  ],
  invalid: [
    {
      code: 'query(`SELECT * FROM ${table} WHERE id = ?`, [id]);',
      errors: [{ messageId: 'dynamicSql', data: { helper: 'query' } }],
    },
    {
      code: 'query<Film>(`SELECT id FROM films LIMIT ${limit}`);',
      errors: [{ messageId: 'dynamicSql', data: { helper: 'query' } }],
    },
    {
      code: "execute('UPDATE users SET ' + fields.join(', ') + ' WHERE id = ?', params);",
      errors: [{ messageId: 'dynamicSql', data: { helper: 'execute' } }],
    },
    {
      code: 'executeMany(`INSERT INTO ${table} (id) VALUES ?`, [rows]);',
      errors: [{ messageId: 'dynamicSql', data: { helper: 'executeMany' } }],
    },
    {
      code: 'queryMany(sql, [ids]);',
      errors: [{ messageId: 'dynamicSql', data: { helper: 'queryMany' } }],
    },
    {
      code: "query(isFilm ? 'SELECT 1 FROM films' : 'SELECT 1 FROM series');",
      errors: [{ messageId: 'dynamicSql', data: { helper: 'query' } }],
    },
    {
      code: 'const SQL = `SELECT 1`;\nquery(SQL);',
      errors: [{ messageId: 'dynamicSql', data: { helper: 'query' } }],
    },
  ],
});
