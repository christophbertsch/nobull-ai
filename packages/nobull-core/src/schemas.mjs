export const Schemas = {
  HealthV1: (j) => !!j && j.ok === true && typeof j.version === 'string'
};