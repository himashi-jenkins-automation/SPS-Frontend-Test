pipeline {
    agent any
    stages {
        stage('Checkout') {
            steps {
                echo "Checking out frontend code..."
                checkout scm
            }
        }
        stage('Build') {
            steps {
                echo "Building frontend..."
                bat 'npm install'
                bat 'npm run build'
            }
        }
    }
    post {
        success {
            echo "û Build successful!"
        }
        failure {
            echo "? Build failed!"
        }
    }
}
