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
                sh '''
                    trivy fs --scanners secret \
                      --skip-dirs .git \
                      --exit-code 1 --timeout 10m .
                '''
            }
        }

        stage('Validate Application') {
            steps {
                sh '''
                    docker build --pull --target builder \
                      -t easyshop-ci-builder:$IMAGE_TAG .

                    docker run --rm \
                      easyshop-ci-builder:$IMAGE_TAG \
                      npm audit --omit=dev --audit-level=high
                '''
            }
        }

        stage('Build Application Image') {
            steps {
                sh '''
                    docker build -t $APP_IMAGE:$IMAGE_TAG .
                '''
            }
        }

        stage('Build Migration Image') {
            steps {
                sh '''
                    docker build \
                      -f scripts/Dockerfile.migration \
                      -t $MIGRATION_IMAGE:$IMAGE_TAG .
                '''
            }
        }

        stage('Trivy Security Scan') {
            steps {
                sh '''
                    trivy image --image-src docker \
                      --scanners vuln,secret \
                      --severity HIGH,CRITICAL \
                      --exit-code 1 --timeout 10m \
                      $APP_IMAGE:$IMAGE_TAG

                    trivy image --image-src docker \
                      --scanners vuln,secret \
                      --severity HIGH,CRITICAL \
                      --exit-code 1 --timeout 10m \
                      $MIGRATION_IMAGE:$IMAGE_TAG
                '''
            }
        }

        stage('Push Docker Images') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'docker-hub-credentials',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_TOKEN'
                )]) {
                    sh '''
                        set +x
                        set -eu

                        export DOCKER_CONFIG=$(mktemp -d)
                        trap 'rm -rf "$DOCKER_CONFIG"' EXIT

                        printf '%s' "$DOCKER_TOKEN" | \
                          docker login -u "$DOCKER_USER" \
                          --password-stdin

                        push_with_retry() {
    for attempt in 1 2 3; do
        if docker push "$1"; then
            return 0
        fi

        echo "Push failed on attempt $attempt"
        if [ "$attempt" -lt 3 ]; then
            sleep 15
        fi
    done

    return 1
}

push_with_retry "$APP_IMAGE:$IMAGE_TAG"
push_with_retry "$MIGRATION_IMAGE:$IMAGE_TAG"
                    '''
                }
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
