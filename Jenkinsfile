@Library('easyshop-shared@main') _

pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        disableRestartFromStage()
        timestamps()
    }

    environment {
        APP_IMAGE = 'gongaakshay71/easyshop-app'
        MIGRATION_IMAGE = 'gongaakshay71/easyshop-migration'
        MANIFEST = 'kubernetes/08-easyshop-deployment.yaml'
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

        stage('Detect GitOps Commit') {
            steps {
                script {
                    def message = sh(
                        script: 'git log -1 --format=%s',
                        returnStdout: true
                    ).trim()
                    def files = sh(
                        script: 'git diff-tree --root --no-commit-id --name-only -r HEAD',
                        returnStdout: true
                    ).trim()
                    env.SKIP_CI = (
                        message.startsWith('chore(gitops): publish image ') &&
                        files == env.MANIFEST
                    ) ? 'true' : 'false'
                    echo "Skip CI: ${env.SKIP_CI}"
                }
            }
        }

        stage('CI and GitOps') {
            when {
                expression { env.SKIP_CI == 'false' }
            }
            stages {
                stage('Repository Secret Scan') {
                    steps { secretScan() }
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
                stage('Update Kubernetes Manifest') {
                    steps {
                        withCredentials([gitUsernamePassword(
                            credentialsId: 'github-credentials',
                            gitToolName: 'Default'
                        )]) {
                            sh '''
                                set +x
                                set -eu

                                git fetch origin refs/heads/main

                                if [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
                                    echo "Main branch has changed. Refusing stale deployment."
                                    exit 1
                                fi

                                sed -i "s|^          image: gongaakshay71/easyshop-app:.*$|          image: ${APP_IMAGE}:${IMAGE_TAG}|" "$MANIFEST"
                                grep -Fx "          image: ${APP_IMAGE}:${IMAGE_TAG}" "$MANIFEST"
                                git add "$MANIFEST"

                                if git diff --cached --quiet; then
                                    echo "Manifest already updated"
                                    exit 0
                                fi

                                git -c user.name="EasyShop CI" \
                                    -c user.email="jenkins@localhost" \
                                    commit -m "chore(gitops): publish image ${IMAGE_TAG}"

                                git push origin HEAD:refs/heads/main
                            '''
                        }
                    }
                }
            }
        }
    }

    post {
        success {
            script {
                if (env.SKIP_CI == 'true') {
                    echo 'GitOps-only commit detected. CI safely skipped.'
                } else {
                    echo 'CI and GitOps pipeline completed successfully!'
                    echo "Published application: ${APP_IMAGE}:${IMAGE_TAG}"
                    echo "Published migration: ${MIGRATION_IMAGE}:${IMAGE_TAG}"
                }
            }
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
