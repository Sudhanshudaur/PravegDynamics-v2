package com.pravegdynamics.common;

import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.net.URI;
import java.util.stream.Collectors;

/**
 * Global exception handler returning RFC 7807 Problem Detail JSON for all errors.
 *
 * <p>All 4xx/5xx responses follow the structure:
 * <pre>{@code
 * {
 *   "type": "https://pravegdynamics.in/errors/<slug>",
 *   "title": "Human-readable title",
 *   "status": 400,
 *   "detail": "Specific message",
 *   "instance": "/api/v1/predict"
 * }
 * }</pre>
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final String ERROR_BASE = "https://pravegdynamics.in/errors/";

    /** Bean validation failure on a request body (@Valid). */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException ex, WebRequest request) {

        String detail = ex.getBindingResult().getFieldErrors().stream()
                .map(FieldError::getDefaultMessage)
                .collect(Collectors.joining("; "));

        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detail);
        pd.setType(URI.create(ERROR_BASE + "validation-failed"));
        pd.setTitle("Request validation failed");
        return ResponseEntity.badRequest().body(pd);
    }

    /** Bean validation failure on method parameters (@Validated). */
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ProblemDetail> handleConstraintViolation(
            ConstraintViolationException ex) {

        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, ex.getMessage());
        pd.setType(URI.create(ERROR_BASE + "validation-failed"));
        pd.setTitle("Constraint violation");
        return ResponseEntity.badRequest().body(pd);
    }

    /** Domain-level bad request (e.g. negative sink rate, wind too high). */
    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ProblemDetail> handleBadRequest(BadRequestException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, ex.getMessage());
        pd.setType(URI.create(ERROR_BASE + ex.getSlug()));
        pd.setTitle("Bad request");
        return ResponseEntity.badRequest().body(pd);
    }

    /** Point outside any loaded DEM tile. */
    @ExceptionHandler(UnprocessableEntityException.class)
    public ResponseEntity<ProblemDetail> handleUnprocessable(UnprocessableEntityException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage());
        pd.setType(URI.create(ERROR_BASE + ex.getSlug()));
        pd.setTitle("Unprocessable entity");
        return ResponseEntity.unprocessableEntity().body(pd);
    }

    /** Weather service unavailable and no cached data exists. */
    @ExceptionHandler(ServiceUnavailableException.class)
    public ResponseEntity<ProblemDetail> handleServiceUnavailable(
            ServiceUnavailableException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        pd.setType(URI.create(ERROR_BASE + ex.getSlug()));
        pd.setTitle("Service temporarily unavailable");
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(pd);
    }

    /** Missing route or static resource (HTTP 404). */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ProblemDetail> handleNotFound(NoResourceFoundException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND,
                "Endpoint not found. Use /api/v1/* or /swagger-ui.html for API docs.");
        pd.setType(URI.create(ERROR_BASE + "not-found"));
        pd.setTitle("Not found");
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(pd);
    }

    /** Catch-all for unexpected exceptions. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpected(Exception ex) {
        log.error("Unexpected error: {}", ex.getMessage(), ex);
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "An unexpected error occurred. Please try again later.");
        pd.setType(URI.create(ERROR_BASE + "internal-error"));
        pd.setTitle("Internal server error");
        return ResponseEntity.internalServerError().body(pd);
    }
}
