// Plain-language messages for the errors the local service returns.
SG.explain = function (r) {
  const known = {
    no_backend: 'The scanner is not running. Close SentivoGuard from the tray and start it again.',
    missing_target: 'Choose something to check first.',
    path_not_found: 'That folder or file does not exist.',
    not_a_directory: 'Choose a folder, not a file.',
    not_dir_or_file: 'Choose a folder or a file.',
    not_a_file: 'Choose a file, not a folder.',
    no_package_json: 'There is no package.json in this folder, so it is not an npm package.',
    package_json_invalid: 'The package.json file in this folder is damaged.',
    invalid_github_url: 'Enter a GitHub address such as https://github.com/owner/project.',
    git_not_available: 'Checking GitHub needs the free Git program (git-scm.com). Install it and try again.',
    clone_failed: 'Could not download that repository. Check the address and that it is public.',
    repo_too_large: 'That repository is too large to check.',
    docker_not_available: 'Checking images needs Docker Desktop, installed and running.',
    inspect_failed: 'Docker does not have that image. Download it with "docker pull" first.',
    unsupported_format: 'Choose a .crx, .xpi or .zip file.',
    zip_parse_failed: 'That extension file is damaged.',
    no_manifest_json: 'That file is not a browser extension.',
    platform_unsupported: 'This information is only available on Windows.',
    not_found: 'The file is no longer there.',
    forbidden_location: 'Windows needs this file or location, so SentivoGuard will not move it.',
    move_failed: 'The file could not be moved. It may be open in another program, or need administrator rights.',
    timeout: 'Windows took too long to answer. Try again.'
  };
  const code = r && r.error;
  return known[code] || 'Something went wrong' + (code ? ' (' + code + ')' : '') + '.' + (r && r.detail ? '\n' + String(r.detail).slice(0, 200) : '');
};
