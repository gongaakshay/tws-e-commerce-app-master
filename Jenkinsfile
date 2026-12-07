@Library('easyshop-shared@main') _

pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timestamps()
    }

    environment {
        APP_IMAGE = 'gongaakshay71/easyshop-app'
        MIGRATION_IMAGE = 'gongaakshay71/easyshop-migration'
    }

    stages {
        stage('Checkout Code') {
            steps {
                deleteDir()
                checkout scm

                script {
                    env.SHORT_COMMIT = sh(
                        script: 'git rev-parse --short=12 HEAD',
                        returnStdout: true
                    ).trim()

                    env.IMAGE_TAG = "ci-${BUILD_NUMBER}-${SHORT_COMMIT}"
                }
            }
        }

        stage('Repository Secret Scan') {
            steps {
                secretScan()
            }
        }

        stage('Validate Application') {
            steps {
                validateApp("easyshop-ci-builder:${env.IMAGE_TAG}")
            }
        }

        stage('Build Application Image') {
            steps {
                dockerBuild("${env.APP_IMAGE}:${env.IMAGE_TAG}")
            }
        }

        stage('Build Migration Image') {
            steps {
                dockerBuild(
                    "${env.MIGRATION_IMAGE}:${env.IMAGE_TAG}",
                    'scripts/Dockerfile.migration'
                )
            }
        }

        stage('Trivy Security Scan') {
            steps {
                trivyScan("${env.APP_IMAGE}:${env.IMAGE_TAG}")
                trivyScan("${env.MIGRATION_IMAGE}:${env.IMAGE_TAG}")
            }
        }

        stage('Push Docker Images') {
            steps {
                dockerPush(
                    "${env.APP_IMAGE}:${env.IMAGE_TAG}",
                    'docker-hub-credentials'
                )

                dockerPush(
                    "${env.MIGRATION_IMAGE}:${env.IMAGE_TAG}",
                    'docker-hub-credentials'
                )
            }
        }
    }

    post {
        success {
            echo 'CI pipeline completed successfully!'
            echo "Published application: ${APP_IMAGE}:${IMAGE_TAG}"
            echo "Published migration: ${MIGRATION_IMAGE}:${IMAGE_TAG}"
        }

        failure {
            echo 'Pipeline failed. Check the console output.'
        }

        always {
            sh '''
                if [ -n "${IMAGE_TAG:-}" ]; then
                    docker image rm \
                      easyshop-ci-builder:$IMAGE_TAG || true
                fi
            '''
        }
    }
}
