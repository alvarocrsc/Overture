import rule from '../rules/express-hide-powered-by.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('express-hide-powered-by', rule, {
  valid: [
    "const app = express();\napp.disable('x-powered-by');\napp.use(express.json());",
    'const router = Router();\nrouter.get("/", handler);',
    'app.use(express.json());\napp.use(express.urlencoded({ extended: true }));',
  ],
  invalid: [
    {
      code: 'const app = express();\napp.use(express.json());',
      errors: [{ messageId: 'poweredByEnabled' }],
    },
    {
      code: "const app = express();\napp.disable('etag');",
      errors: [{ messageId: 'poweredByEnabled' }],
    },
  ],
});
