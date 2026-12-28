'use strict'

const { test } = require('node:test')
const Fastify = require('fastify')
const plugin = require('..')

test('Should return a validation error', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  const data = response.json()
  t.assert.deepStrictEqual(data, {
    code: 'FST_RESPONSE_VALIDATION_FAILED_VALIDATION',
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'response/answer must be number'
  })
})

test('Should support shortcut schema syntax', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          answer: { type: 'number' }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(response.payload), {
    code: 'FST_RESPONSE_VALIDATION_FAILED_VALIDATION',
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'response/answer must be number'
  })
})

test('Should check only the assigned status code', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '3xx': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(response.payload), {
    statusCode: 500,
    code: 'FST_ERR_MISSING_SERIALIZATION_FN',
    error: 'Internal Server Error',
    message: 'Missing serialization function. Key "200"'
  })
})

/**
 * OpenAPI 3.1.0 - Responses Object - 2XX status filter in upper case
 * https://github.com/OAI/OpenAPI-Specification/blob/main/versions/3.1.0.md#responses-object
 */
test('Should use response matching 5XX instead of default', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2XX': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        },
        default: {
          type: 'object',
          properties: {
            error_message: { type: 'string' }
          },
          required: [
            'error_message'
          ]
        }
      }
    },
    handler: async () => {
      return { answer: 42 }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: 42 })
})

/**
 * OpenAPI 3.1.0 - Responses Object - default
 * https://github.com/OAI/OpenAPI-Specification/blob/main/versions/3.1.0.md#responses-object
 */
test('Should fallback to default response if nothing matches', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2XX': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        },
        default: {
          type: 'object',
          properties: {
            error_message: { type: 'string' }
          },
          required: [
            'error_message'
          ]
        }
      }
    },
    handler: async (_req, reply) => {
      reply.status(500).send({ error_message: 'the answer is 42' })
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { error_message: 'the answer is 42' })
})

test('Should check media types', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          content: {
            'application/geo+json': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'number' }
                }
              }
            }
          }
        }
      }
    },
    handler: async (_req, reply) => {
      reply.header('Content-Type', 'application/not+json')
      return { answer: 42 }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(response.payload), {
    code: 'FST_RESPONSE_VALIDATION_SCHEMA_NOT_DEFINED',
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'No schema defined for media type application/not+json'
  })
})

test('Should support media types', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          content: {
            'application/a+json': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'boolean' }
                }
              }
            },
            'application/b+json': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'number' }
                }
              }
            }
          }
        }
      }
    },
    handler: async (_req, reply) => {
      reply.header('Content-Type', 'application/b+json')
      return { answer: 42 }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: 42 })
})

test('Should fall back to the match-all media type', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          content: {
            '*/*': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'number' }
                }
              }
            }
          }
        }
      }
    },
    handler: async (req) => {
      return { answer: req.query.answer === 'invalid' ? 'invalid' : 42 }
    }
  })

  const valid = await fastify.inject({ method: 'GET', url: '/' })
  t.assert.strictEqual(valid.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(valid.payload), { answer: 42 })

  const invalid = await fastify.inject({ method: 'GET', url: '/?answer=invalid' })
  t.assert.strictEqual(invalid.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(invalid.payload), {
    code: 'FST_RESPONSE_VALIDATION_FAILED_VALIDATION',
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'response/answer must be number'
  })
})

test('Should prefer the exact media type over the match-all one', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          content: {
            'application/b+json': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'number' }
                }
              }
            },
            '*/*': {
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'boolean' }
                }
              }
            }
          }
        }
      }
    },
    handler: async (_req, reply) => {
      reply.header('Content-Type', 'application/b+json')
      return { answer: 42 }
    }
  })

  const response = await fastify.inject({ method: 'GET', url: '/' })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: 42 })
})

test('Should check anyOf Schema', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          anyOf: [
            {
              type: 'object',
              properties: {
                answer: { type: 'number' }
              }
            }
          ]
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.strictEqual(JSON.parse(response.payload).error, 'Internal Server Error')
  t.assert.strictEqual(JSON.parse(response.payload).message, 'response/answer must be number, response must match a schema in anyOf')
})

test('response validation is set, but no response schema given returns unvalidated response', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {},
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: '42' })
})

test('Override default ajv options', async t => {
  const fastify = Fastify()
  await fastify.register(plugin, { ajv: { coerceTypes: true } })

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: 42 })
})

test('Disable response validation for a specific route', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    responseValidation: false,
    schema: {
      response: {
        '2xx': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: 42 })
})

test('Disable response validation for every route', async t => {
  const fastify = Fastify()
  await fastify.register(plugin, { responseValidation: false })

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(JSON.parse(response.payload), { answer: 42 })
})

test('Enable response status code validation for a specific route', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  fastify.route({
    method: 'GET',
    url: '/',
    responseStatusCodeValidation: true,
    schema: {
      response: {
        204: {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: 42 }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(response.payload), {
    code: 'FST_RESPONSE_VALIDATION_SCHEMA_NOT_DEFINED',
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'No schema defined for status code 200'
  })
})

test('Enable response status code validation for every route', async t => {
  const fastify = Fastify()
  await fastify.register(plugin, { responseStatusCodeValidation: true })

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        204: {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    handler: async () => {
      return { answer: '42' }
    }
  })

  const response = await fastify.inject({
    method: 'GET',
    url: '/'
  })

  t.assert.strictEqual(response.statusCode, 500)
  t.assert.deepStrictEqual(JSON.parse(response.payload), {
    code: 'FST_RESPONSE_VALIDATION_SCHEMA_NOT_DEFINED',
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'No schema defined for status code 200'
  })
})

async function injectWithPreSerialization (preSerialization, answer, pluginOpts) {
  const fastify = Fastify()
  await fastify.register(plugin, pluginOpts)

  fastify.route({
    method: 'GET',
    url: '/',
    schema: {
      response: {
        '2xx': {
          type: 'object',
          properties: {
            answer: { type: 'number' }
          }
        }
      }
    },
    preSerialization,
    handler: async () => {
      return { answer }
    }
  })

  return fastify.inject({
    method: 'GET',
    url: '/'
  })
}

test('Should support a preSerialization hook defined as a function', async t => {
  const calls = []
  const hook = (_req, _reply, payload, done) => {
    calls.push('user')
    done(null, payload)
  }

  const valid = await injectWithPreSerialization(hook, 42)
  t.assert.strictEqual(valid.statusCode, 200)
  t.assert.deepStrictEqual(valid.json(), { answer: 42 })

  const invalid = await injectWithPreSerialization(hook, '42')
  t.assert.strictEqual(invalid.statusCode, 500)
  t.assert.strictEqual(invalid.json().code, 'FST_RESPONSE_VALIDATION_FAILED_VALIDATION')
  t.assert.deepStrictEqual(calls, ['user', 'user'])
})

test('Should run a preSerialization hook defined as a function before the validation', async t => {
  const hook = async (_req, _reply, payload) => ({ answer: Number(payload.answer) })

  const response = await injectWithPreSerialization(hook, '42')
  t.assert.strictEqual(response.statusCode, 200)
  t.assert.deepStrictEqual(response.json(), { answer: 42 })
})

test('Should support a preSerialization hook defined as an array', async t => {
  const calls = []
  const hooks = [
    (_req, _reply, payload, done) => {
      calls.push('first')
      done(null, payload)
    },
    (_req, _reply, payload, done) => {
      calls.push('second')
      done(null, payload)
    }
  ]

  const valid = await injectWithPreSerialization(hooks, 42)
  t.assert.strictEqual(valid.statusCode, 200)

  const invalid = await injectWithPreSerialization(hooks, '42')
  t.assert.strictEqual(invalid.statusCode, 500)
  t.assert.strictEqual(invalid.json().code, 'FST_RESPONSE_VALIDATION_FAILED_VALIDATION')
  t.assert.deepStrictEqual(calls, ['first', 'second', 'first', 'second'])
  t.assert.strictEqual(hooks.length, 2)
})

test('Should not mutate a preSerialization array shared between routes', async t => {
  const fastify = Fastify()
  await fastify.register(plugin)

  const hooks = [(_req, _reply, payload, done) => done(null, payload)]
  fastify.get('/a', {
    schema: { response: { 200: { type: 'object', properties: { a: { type: 'number' } } } } },
    preSerialization: hooks
  }, async () => ({ a: 1 }))
  fastify.get('/b', {
    schema: { response: { 200: { type: 'object', properties: { b: { type: 'number' } } } } },
    preSerialization: hooks
  }, async () => ({ b: '1' }))

  const a = await fastify.inject({ method: 'GET', url: '/a' })
  t.assert.strictEqual(a.statusCode, 200)
  const b = await fastify.inject({ method: 'GET', url: '/b' })
  t.assert.strictEqual(b.statusCode, 500)
  t.assert.strictEqual(hooks.length, 1)
})

test('Should not touch a preSerialization hook when response validation is disabled', async t => {
  const hook = (_req, _reply, payload, done) => done(null, payload)

  const route = await injectWithPreSerialization(hook, '42', { responseValidation: false })
  t.assert.strictEqual(route.statusCode, 200)
})

test('Should validate when no preSerialization hook is defined', async t => {
  const response = await injectWithPreSerialization(undefined, '42')
  t.assert.strictEqual(response.statusCode, 500)
})
