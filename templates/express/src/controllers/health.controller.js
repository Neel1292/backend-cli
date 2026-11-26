function getHealth(req, res) {
  res.status(200).json({
    success: true,
    message: 'API is healthy',
    environment: req.app.get('env')
  });
}

module.exports = { getHealth };
