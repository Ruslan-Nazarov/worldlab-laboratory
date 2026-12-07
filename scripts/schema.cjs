// Compile runtime validators from the public DTOs at build time. The renderer CSP forbids eval.
const { createGenerator } = require('ts-json-schema-generator');
const Ajv = require('ajv');
const standalone = require('ajv/dist/standalone').default;
const fs = require('node:fs');
const generator = createGenerator({ path: 'src/core-model/types.ts', tsconfig: 'tsconfig.json',
  type: 'Workspace', skipTypeCheck: true, additionalProperties: true });
const schema = generator.createSchema('Workspace');
const ajv = new Ajv({ strict: false, code: { source: true, esm: true }, inlineRefs: false });
schema.$id = 'worldlab';
ajv.addSchema(schema);
const validators = Object.fromEntries(['World', 'Workspace', 'LabStates', 'CityState'].map(type => [type, 'worldlab#/definitions/' + type]));
const dir = 'src/core-model/generated';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/validate.js', standalone(ajv, validators));
