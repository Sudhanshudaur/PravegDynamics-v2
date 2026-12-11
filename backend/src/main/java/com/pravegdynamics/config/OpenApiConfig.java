package com.pravegdynamics.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * SpringDoc OpenAPI configuration.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI openAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("PravegDynamics API")
                        .description("""
                                Paragliding glide-reach decision support API.

                                **DISCLAIMER:** Decision support only. Not a safety guarantee.
                                Thermals, gusts and local conditions are not modelled.
                                Pilot judgement and official weather briefings take priority.
                                """)
                        .version("v1")
                        .contact(new Contact()
                                .name("PravegDynamics")
                                .url("https://github.com/pravegdynamics"))
                        .license(new License()
                                .name("Private — all rights reserved")))
                .servers(List.of(
                        new Server().url("http://localhost:8080").description("Local development")));
    }
}
