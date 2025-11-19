export function success(res, message = '', data = null, code = 200) {
  return res.status(code).json({ status: 'success', message, data });
}

export function error(res, message = '', data = null, code = 400) {
  return res.status(code).json({ status: 'error', message, data });
}

export const cleanPrismaError = (err) => {
  if (!err || !err.message) return "Unknown error";

  let msg = err.message;
  msg = msg.replace(/data:\s*{[\s\S]*?},?\n?/g, "data: { }");
  msg = msg.trim();

  return msg;
};
