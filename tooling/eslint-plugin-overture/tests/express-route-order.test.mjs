import rule from '../rules/express-route-order.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('express-route-order', rule, {
  valid: [
    "router.get('/trending', a);\nrouter.get('/:tmdbId', b);",
    "router.get('/:tmdbId', a);\nrouter.get('/:tmdbId/trailer', b);",
    "router.put('/:id', a);\nrouter.get('/me', b);",
    "films.get('/:id', a);\nusers.get('/me', b);",
    "router.get('/me/favorites', a);\nrouter.get('/:id/favorites', b);",
    "router.get('/:id/like', a);\nrouter.get('/:id/comments', b);",
    "router.use('/:id', a);\nrouter.get('/me', b);",
    "router.get(path, a);\nrouter.get('/me', b);",
  ],
  invalid: [
    {
      code: "router.get('/:id', a);\nrouter.get('/me', b);",
      errors: [{ messageId: 'shadowed', data: { method: 'GET', path: '/me', shadowingPath: '/:id', line: '1' } }],
    },
    {
      code: "router.get('/:id/favorites', a);\nrouter.get('/me/favorites', b);",
      errors: [{ messageId: 'shadowed' }],
    },
    {
      code: "router.all('/:id', a);\nrouter.post('/folders', b);",
      errors: [{ messageId: 'shadowed' }],
    },
    {
      code: "app.get('/:tmdbId', a);\napp.get('/trending', b);\napp.get('/search', c);",
      errors: [{ messageId: 'shadowed' }, { messageId: 'shadowed' }],
    },
  ],
});
