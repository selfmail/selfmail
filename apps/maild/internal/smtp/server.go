package smtp

import (
	"fmt"
	"io"
	"log"
	"time"

	"github.com/emersion/go-smtp"
	"github.com/selfmail/selfmail/apps/maild/internal/recipient"
)

// Basically a tyescript object with methods for handling smtp connection
type Backend struct{}

// NewSession is called after client greeting (EHLO, HELO).
// Equivalent to connection in the smtp-server js package
func (bkd *Backend) NewSession(c *smtp.Conn) (smtp.Session, error) {
	c.Conn()
	return &Session{}, nil
}

// A Session is returned after successful login.
type Session struct {
	user string
}

func (s *Session) Mail(from string, opts *smtp.MailOptions) error {
	s.user = from
	log.Println("Mail from:", from)
	return nil
}

func (s *Session) Rcpt(to string, opts *smtp.RcptOptions) error {
	exists := recipient.CheckRecipient(to)
	if !exists {
		return &smtp.SMTPError{
			Code:         550,
			Message:      "Recipient does not exist",
			EnhancedCode: smtp.EnhancedCode{5, 1, 1},
		}
	}
	return nil
}

func (s *Session) Data(r io.Reader) error {
	fmt.Println(s.user)
	if b, err := io.ReadAll(r); err != nil {
		return err
	} else {
		log.Println("Data:", string(b))
	}
	return nil
}

func (s *Session) Reset() {}

func (s *Session) Logout() error {
	return nil
}

// ExampleServer runs an example SMTP server.
//
// It can be tested manually with e.g. netcat:
//
//	> netcat -C localhost 1025
//	EHLO localhost
//	AUTH PLAIN
//	AHVzZXJuYW1lAHBhc3N3b3Jk
//	MAIL FROM:<root@nsa.gov>
//	RCPT TO:<root@gchq.gov.uk>
//	DATA
//	Hey <3
//	.
func StartServer() {
	be := &Backend{}

	s := smtp.NewServer(be)

	s.Addr = "localhost:1025"
	s.Domain = "localhost"
	s.WriteTimeout = 10 * time.Second
	s.ReadTimeout = 10 * time.Second
	s.MaxMessageBytes = 1024 * 1024
	s.MaxRecipients = 50
	s.AllowInsecureAuth = true

	log.Println("Starting server at", s.Addr)
	if err := s.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
