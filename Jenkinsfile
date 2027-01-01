// The project's CI on a Jenkins server (DEP-JENKINS-01). The work is in scripts/: this file has only the order and the
// logins.
//
//   main             build, scan and push the images
//   a tag v1.5.0     release what was already built on main (DEP-CI-03a)
//
// It runs no tests, to save the server's memory (docs/adr/0007-tests-on-the-developers-computer.md). So before every push
// to main, run scripts/verify.sh on your own computer. It publishes no packages either.

pipeline {
  agent any
  options {
    disableConcurrentBuilds()                       // one after the other, so "latest" is always the newest
    timeout(time: 90, unit: 'MINUTES')              // the first build is the slowest: nothing is cached yet
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }
  environment {
    TOOLS = "${env.JENKINS_HOME}/tools/newstarters-talk"       // stays between builds
    PATH = "${env.JENKINS_HOME}/tools/newstarters-talk:${env.PATH}"
    TRIVY_TIMEOUT = '30m'                           // 5 minutes are too short for its first database and our largest image
  }
  stages {
    stage('Clean') {                                // nothing from the build before may help this one
      steps { sh 'git clean -ffdx --quiet' }
    }
    stage('Tools') {
      when { branch 'main' }
      steps { sh 'bash scripts/jenkins/install-trivy.sh "$TOOLS"' }
    }
    stage('Build images') {
      when { branch 'main' }
      steps { sh 'bash scripts/build.sh' }
    }
    stage('Scan images') {                          // before anybody can use them (SEC-DEP-02)
      when { branch 'main' }
      steps { sh 'bash scripts/scan.sh images' }
    }
    stage('Push images') {
      when { branch 'main' }
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry', usernameVariable: 'REGISTRY_USER', passwordVariable: 'REGISTRY_TOKEN')]) {
          sh 'bash scripts/push.sh'
        }
      }
    }
    stage('Release images') {                       // gives them the version. Nothing is built again (DEP-IMG-03)
      when { buildingTag() }
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry', usernameVariable: 'REGISTRY_USER', passwordVariable: 'REGISTRY_TOKEN')]) {
          sh 'bash scripts/tag-images.sh "$TAG_NAME"'
        }
      }
    }
  }
}
