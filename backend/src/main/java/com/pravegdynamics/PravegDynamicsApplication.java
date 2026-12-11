package com.pravegdynamics;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.scheduling.annotation.EnableScheduling;

import com.pravegdynamics.config.AppProperties;

/**
 * PravegDynamics — paragliding glide-reach decision support service.
 *
 * <p>DISCLAIMER: This service is for decision support only. It is not a safety
 * guarantee. Thermals, gusts and local conditions are not modelled. Pilot
 * judgement and official weather briefings take priority.
 */
@SpringBootApplication
@EnableCaching
@EnableScheduling
@EnableConfigurationProperties(AppProperties.class)
public class PravegDynamicsApplication {

    public static void main(String[] args) {
        SpringApplication.run(PravegDynamicsApplication.class, args);
    }
}
