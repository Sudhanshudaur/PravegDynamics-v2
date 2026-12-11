package com.pravegdynamics.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Forwards React Router client-side routes to {@code /index.html} when the
 * frontend bundle is served from Spring Boot's static resources.
 */
@Controller
public class SpaForwardController {

    @GetMapping({"/login", "/register", "/setup", "/planner", "/privacy"})
    public String forwardSpaRoutes() {
        return "forward:/index.html";
    }
}
