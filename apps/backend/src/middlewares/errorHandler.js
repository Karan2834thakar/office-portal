import { StatusCodes } from "http-status-codes";

export const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
  return res.status(statusCode).json({
    success: false,
    message: err.message ?? "Something went wrong"
  });
};
